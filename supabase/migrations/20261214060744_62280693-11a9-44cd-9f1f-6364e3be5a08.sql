CREATE TABLE public.shift_safe_drops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  branch_id uuid,
  shift_id uuid NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  taken_by text NOT NULL,
  recorded_by uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shift_safe_drops_shift_id_idx ON public.shift_safe_drops (shift_id);
CREATE INDEX shift_safe_drops_admin_created_idx ON public.shift_safe_drops (admin_id, created_at);

GRANT SELECT, DELETE ON public.shift_safe_drops TO authenticated;
GRANT ALL ON public.shift_safe_drops TO service_role;

ALTER TABLE public.shift_safe_drops ENABLE ROW LEVEL SECURITY;

CREATE POLICY "safe_drops_select_own_branch" ON public.shift_safe_drops
  FOR SELECT TO authenticated
  USING (admin_id = public.get_my_admin_id() AND public.has_branch_read_access(admin_id, branch_id));

CREATE POLICY "safe_drops_delete_owner_only" ON public.shift_safe_drops
  FOR DELETE TO authenticated
  USING (admin_id = public.get_my_admin_id() AND public.get_my_role() = 'admin');

ALTER TABLE public.shift_reconciliations
  ADD COLUMN IF NOT EXISTS mid_shift_safe_drops numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS float_accepted_by uuid,
  ADD COLUMN IF NOT EXISTS float_accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS float_accepted_amount numeric;

-- Record a safe drop against an open shift (checked server-side).
CREATE OR REPLACE FUNCTION public.record_safe_drop(p_shift_id uuid, p_amount numeric, p_taken_by text, p_note text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_admin uuid := public.get_my_admin_id();
  v_shift public.shifts%ROWTYPE;
  v_taken text := btrim(COALESCE(p_taken_by, ''));
  v_note text := NULLIF(btrim(COALESCE(p_note, '')), '');
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR v_admin IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  SELECT * INTO v_shift FROM public.shifts WHERE id = p_shift_id AND admin_id = v_admin;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shift not found'; END IF;
  IF v_shift.status <> 'open' THEN RAISE EXCEPTION 'This shift is already closed'; END IF;
  IF NOT public.has_branch_write_access(v_admin, v_shift.branch_id) THEN
    RAISE EXCEPTION 'You cannot record cash for this branch';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 10000000 THEN
    RAISE EXCEPTION 'Enter a valid amount';
  END IF;
  IF length(v_taken) < 1 OR length(v_taken) > 80 THEN
    RAISE EXCEPTION 'Enter who took the cash';
  END IF;
  IF v_note IS NOT NULL AND length(v_note) > 200 THEN
    RAISE EXCEPTION 'Note is too long';
  END IF;

  INSERT INTO public.shift_safe_drops (admin_id, branch_id, shift_id, amount, taken_by, recorded_by, note)
  VALUES (v_admin, v_shift.branch_id, v_shift.id, round(p_amount, 2), v_taken, public.get_my_profile_id(), v_note)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.record_safe_drop(uuid, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_safe_drop(uuid, numeric, text, text) TO authenticated;

-- Mid-shift total on the closing record always comes from the recorded drops.
CREATE OR REPLACE FUNCTION public.set_recon_mid_shift_drops()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.mid_shift_safe_drops := COALESCE((
    SELECT sum(d.amount) FROM public.shift_safe_drops d
    WHERE d.shift_id = NEW.shift_id AND d.admin_id = NEW.admin_id
  ), 0);
  NEW.float_accepted_by := NULL;
  NEW.float_accepted_at := NULL;
  NEW.float_accepted_amount := NULL;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.set_recon_mid_shift_drops() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_recon_mid_shift_drops
  BEFORE INSERT ON public.shift_reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.set_recon_mid_shift_drops();

-- The incoming cashier accepts the previous float on their own login.
CREATE OR REPLACE FUNCTION public.confirm_shift_float(p_shift_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_admin uuid := public.get_my_admin_id();
  v_profile uuid := public.get_my_profile_id();
  v_shift public.shifts%ROWTYPE;
  v_prev public.shift_reconciliations%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR v_admin IS NULL OR v_profile IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  SELECT * INTO v_shift FROM public.shifts
  WHERE id = p_shift_id AND admin_id = v_admin AND status = 'open'
    AND user_id IN (v_profile, auth.uid());
  IF NOT FOUND THEN RAISE EXCEPTION 'Open shift not found for this login'; END IF;

  SELECT * INTO v_prev FROM public.shift_reconciliations
  WHERE admin_id = v_admin
    AND branch_id IS NOT DISTINCT FROM v_shift.branch_id
    AND closed_at <= COALESCE(v_shift.opened_at, v_shift.created_at, now())
  ORDER BY closed_at DESC
  LIMIT 1;
  IF NOT FOUND OR v_prev.float_accepted_by IS NOT NULL THEN
    RETURN jsonb_build_object('accepted', false);
  END IF;

  UPDATE public.shift_reconciliations
  SET float_accepted_by = v_profile,
      float_accepted_at = now(),
      float_accepted_amount = v_shift.opening_cash
  WHERE id = v_prev.id;

  RETURN jsonb_build_object(
    'accepted', true,
    'previous_float', v_prev.handover_float,
    'accepted_amount', v_shift.opening_cash
  );
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_shift_float(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_shift_float(uuid) TO authenticated;

-- Owner phone alert: say whether the drawer was short or over.
CREATE OR REPLACE FUNCTION public.trigger_antitheft_shift_variance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_auth_uid UUID;
  v_settings RECORD;
  v_cashier_name TEXT;
  v_branch_name TEXT;
  v_variance NUMERIC;
  v_short BOOLEAN;
BEGIN
  IF NOT (COALESCE(OLD.status,'open') != 'closed' AND NEW.status = 'closed') THEN RETURN NEW; END IF;
  IF NEW.actual_closing_cash IS NULL OR NEW.expected_closing_cash IS NULL THEN RETURN NEW; END IF;

  v_variance := ABS(NEW.actual_closing_cash - NEW.expected_closing_cash);
  v_short := NEW.actual_closing_cash < NEW.expected_closing_cash;

  SELECT user_id INTO v_auth_uid FROM profiles WHERE id = NEW.admin_id LIMIT 1;
  SELECT * INTO v_settings FROM shop_settings WHERE user_id = v_auth_uid AND branch_id = NEW.branch_id LIMIT 1;
  IF v_settings IS NULL THEN SELECT * INTO v_settings FROM shop_settings WHERE user_id = v_auth_uid LIMIT 1; END IF;
  IF NOT COALESCE(v_settings.antitheft_shift_variance, true) THEN RETURN NEW; END IF;
  IF v_variance < COALESCE(v_settings.antitheft_shift_variance_amt, 100) THEN RETURN NEW; END IF;

  SELECT name INTO v_cashier_name FROM profiles WHERE id = NEW.user_id OR user_id = NEW.user_id LIMIT 1;
  v_cashier_name := COALESCE(v_cashier_name, 'Staff');
  SELECT name INTO v_branch_name FROM branches WHERE id = NEW.branch_id LIMIT 1;

  PERFORM public.fire_antitheft_alert(
    NEW.admin_id, NEW.branch_id,
    'shift_variance', CASE WHEN v_short THEN 'critical' ELSE 'medium' END,
    NULL, NULL, v_variance,
    v_cashier_name, NEW.user_id,
    CASE WHEN v_short THEN 'Cash SHORT at shift close' ELSE 'Cash over at shift close' END,
    v_cashier_name || ' closed the shift Rs.' || ROUND(v_variance) || CASE WHEN v_short THEN ' short.' ELSE ' over.' END ||
      ' Expected: Rs.' || ROUND(NEW.expected_closing_cash) || ', Counted: Rs.' || ROUND(NEW.actual_closing_cash) ||
      CASE WHEN v_branch_name IS NOT NULL THEN ' at ' || v_branch_name ELSE '' END,
    jsonb_build_object('expected', NEW.expected_closing_cash, 'actual', NEW.actual_closing_cash, 'variance', v_variance, 'short', v_short)
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'trigger_antitheft_shift_variance failed: %', SQLERRM;
  RETURN NEW;
END;
$function$;