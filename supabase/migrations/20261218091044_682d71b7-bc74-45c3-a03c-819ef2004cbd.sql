-- 1. Paused platform admins lose read access like everyone else
CREATE OR REPLACE FUNCTION public.has_branch_read_access(target_admin_id uuid, target_branch_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_status text;
  v_parent_status text;
  v_my_admin_id uuid;
BEGIN
  SELECT p.role, p.status::text, a.status::text, CASE WHEN p.role = 'admin' THEN p.id ELSE p.admin_id END
    INTO v_role, v_status, v_parent_status, v_my_admin_id
  FROM public.profiles p
  LEFT JOIN public.profiles a ON a.id = p.admin_id
  WHERE p.user_id = auth.uid();

  IF v_role IS NULL THEN RETURN FALSE; END IF;

  -- Revoked accounts must not read anything, whatever their role
  IF coalesce(v_status, 'active') <> 'active' THEN RETURN FALSE; END IF;
  IF v_role = 'super_admin' THEN RETURN TRUE; END IF;
  IF v_role = 'user' AND coalesce(v_parent_status, 'active') <> 'active' THEN RETURN FALSE; END IF;

  IF target_admin_id IS NULL OR v_my_admin_id IS NULL THEN RETURN FALSE; END IF;
  IF target_admin_id <> v_my_admin_id THEN RETURN FALSE; END IF;

  IF target_branch_id IS NULL THEN RETURN TRUE; END IF;
  IF v_role = 'admin' THEN RETURN TRUE; END IF;
  IF v_role = 'user' THEN
    IF EXISTS (SELECT 1 FROM public.user_branches WHERE user_id = auth.uid() AND branch_id = target_branch_id) THEN RETURN TRUE; END IF;
  END IF;
  RETURN FALSE;
END;
$function$;

-- 2. The old bill-creation entry point that trusted caller prices is no longer callable from the app
REVOKE ALL ON FUNCTION public.secure_create_bill(uuid,uuid,text,jsonb,numeric,numeric,numeric,text,text,text,text,text,text,text,text,jsonb,numeric,jsonb) FROM PUBLIC, anon, authenticated;

-- 3. Branch settings are returned only for a branch the caller may read
CREATE OR REPLACE FUNCTION public.get_branch_scoped_shop_settings(p_user_id uuid, p_branch_id uuid)
 RETURNS SETOF shop_settings
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_admin uuid; v_main uuid; v_found public.shop_settings;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT (
       p_user_id = auth.uid()
       OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = p_user_id
                  AND (p.id = public.get_my_admin_id() OR p.admin_id = public.get_my_admin_id()))
     ) THEN
    RETURN;
  END IF;
  IF auth.uid() IS NOT NULL AND p_branch_id IS NOT NULL
     AND NOT public.has_branch_read_access(public.get_my_admin_id(), p_branch_id) THEN
    RETURN;
  END IF;
  SELECT * INTO v_found FROM public.shop_settings WHERE user_id = p_user_id AND branch_id = p_branch_id LIMIT 1;
  IF FOUND THEN RETURN NEXT v_found; RETURN; END IF;
  SELECT CASE WHEN p.role = 'admin' THEN p.id ELSE p.admin_id END INTO v_admin FROM public.profiles p WHERE p.user_id = p_user_id LIMIT 1;
  IF v_admin IS NOT NULL THEN
    SELECT id INTO v_main FROM public.branches WHERE admin_id = v_admin AND is_main LIMIT 1;
    IF v_main IS NOT NULL THEN
      SELECT * INTO v_found FROM public.shop_settings WHERE user_id = p_user_id AND branch_id = v_main LIMIT 1;
      IF FOUND THEN RETURN NEXT v_found; RETURN; END IF;
    END IF;
  END IF;
  SELECT * INTO v_found FROM public.shop_settings WHERE user_id = p_user_id ORDER BY branch_id NULLS LAST LIMIT 1;
  IF FOUND THEN RETURN NEXT v_found; END IF;
END $function$;

-- 4. Bill storage status is for the active shop owner only
CREATE OR REPLACE FUNCTION public.get_bill_archive_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
DECLARE v_admin uuid; r jsonb;
BEGIN
  SELECT p.id INTO v_admin FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.role::text = 'admin' AND coalesce(p.status::text, 'active') = 'active'
    LIMIT 1;
  IF v_admin IS NULL THEN RETURN NULL; END IF;
  SELECT jsonb_build_object(
    'active', (SELECT count(*) FROM bills WHERE admin_id = v_admin),
    'archived', (SELECT count(*) FROM bills_archive WHERE admin_id = v_admin),
    'eligible_60d', (SELECT count(*) FROM bills WHERE admin_id = v_admin AND date < current_date - 60),
    'oldest_archived', (SELECT min(date) FROM bills_archive WHERE admin_id = v_admin),
    'pipeline_enabled', (SELECT coalesce(bool_and(history_verified AND edits_verified AND replay_verified AND restore_verified AND signed_in_verified), false) FROM private.bill_archive_gate),
    'scheduled', EXISTS (SELECT 1 FROM cron.job WHERE jobname ILIKE '%bill%archive%' AND active)
  ) INTO r;
  RETURN r;
END $function$;

-- 5. Expenses: no more "anything from the last two days" for every branch member
DROP POLICY IF EXISTS expenses_select ON public.expenses;
CREATE POLICY expenses_select ON public.expenses FOR SELECT TO authenticated
USING (
  public.has_branch_read_access(admin_id, branch_id)
  AND (
    created_by = auth.uid()
    OR public.has_page_permission(auth.uid(), 'expenses')
    OR public.can_read_report_bills(admin_id, branch_id)
  )
);

-- The drawer count still needs the cash paid out during a shift: one total, no expense details
CREATE OR REPLACE FUNCTION private.get_shift_cash_paid_out(p_branch_id uuid, p_since timestamptz DEFAULT NULL, p_date date DEFAULT NULL)
 RETURNS numeric
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := public.get_my_admin_id();
  v_owner boolean;
  v_since timestamptz := p_since;
  v_date date := coalesce(p_date, (now() AT TIME ZONE 'Asia/Kolkata')::date);
  v_total numeric;
BEGIN
  IF auth.uid() IS NULL OR v_admin IS NULL OR public.is_super_admin()
     OR NOT public.has_branch_read_access(v_admin, p_branch_id) THEN
    RAISE EXCEPTION 'Not allowed to view this drawer' USING ERRCODE = '42501';
  END IF;
  IF NOT (public.has_page_permission(auth.uid(), 'billing')
       OR public.has_page_permission(auth.uid(), 'tableBilling')
       OR public.has_page_permission(auth.uid(), 'calci_billing')
       OR public.has_page_permission(auth.uid(), 'reports')
       OR public.has_page_permission(auth.uid(), 'expenses')) THEN
    RAISE EXCEPTION 'Not allowed to view this drawer' USING ERRCODE = '42501';
  END IF;
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role::text = 'admin') INTO v_owner;
  -- Staff can only tally the current shift, never browse older days
  IF NOT v_owner THEN
    IF v_since IS NOT NULL THEN v_since := greatest(v_since, now() - interval '3 days'); END IF;
    IF v_since IS NULL AND v_date < (now() AT TIME ZONE 'Asia/Kolkata')::date - 2 THEN
      RAISE EXCEPTION 'Not allowed to view this drawer' USING ERRCODE = '42501';
    END IF;
  END IF;
  SELECT coalesce(sum(e.amount), 0) INTO v_total
  FROM public.expenses e
  WHERE e.admin_id = v_admin
    AND e.branch_id IS NOT DISTINCT FROM p_branch_id
    AND (e.payment_mode IS NULL OR e.payment_mode = '' OR lower(e.payment_mode) = 'cash')
    AND ((v_since IS NOT NULL AND e.created_at >= v_since) OR (v_since IS NULL AND e.date = v_date));
  RETURN v_total;
END $function$;
REVOKE ALL ON FUNCTION private.get_shift_cash_paid_out(uuid, timestamptz, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_shift_cash_paid_out(uuid, timestamptz, date) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_shift_cash_paid_out(p_branch_id uuid, p_since timestamptz DEFAULT NULL, p_date date DEFAULT NULL)
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$ SELECT private.get_shift_cash_paid_out(p_branch_id, p_since, p_date) $function$;
REVOKE ALL ON FUNCTION public.get_shift_cash_paid_out(uuid, timestamptz, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shift_cash_paid_out(uuid, timestamptz, date) TO authenticated;