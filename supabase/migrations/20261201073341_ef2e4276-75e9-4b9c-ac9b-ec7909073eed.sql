-- 1. Paused / deleted accounts lose tenant identity and admin rights immediately
CREATE OR REPLACE FUNCTION public.get_my_admin_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE(p.admin_id, p.id)
  FROM public.profiles p
  LEFT JOIN public.profiles a ON a.id = p.admin_id
  WHERE p.user_id = auth.uid()
    AND (p.role::text = 'super_admin' OR (
      COALESCE(p.status::text,'active') = 'active'
      AND (p.admin_id IS NULL OR COALESCE(a.status::text,'active') = 'active')))
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL AND COALESCE((
    SELECT p.role::text = 'super_admin'
        OR (p.role::text = 'admin' AND COALESCE(p.status::text,'active') = 'active')
    FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1), false);
$$;

-- 2. Shifts follow current branch assignment
ALTER POLICY "Tenant members can view their shifts" ON public.shifts
  USING (public.is_super_admin() OR (admin_id = public.get_my_admin_id() AND public.has_branch_read_access(admin_id, branch_id)));
ALTER POLICY "Tenant members can update their shifts" ON public.shifts
  USING (public.is_super_admin() OR (admin_id = public.get_my_admin_id() AND public.has_branch_write_access(admin_id, branch_id)))
  WITH CHECK (public.is_super_admin() OR (admin_id = public.get_my_admin_id() AND public.has_branch_write_access(admin_id, branch_id)));

-- 3. Token TV stops when the shop is not active
CREATE OR REPLACE FUNCTION public.get_public_tokens(p_display_key uuid)
RETURNS TABLE(id uuid, bill_no text, kitchen_status text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public','private' AS $$
  SELECT b.id, b.bill_no::text, b.kitchen_status::text, b.created_at
  FROM public.bills b
  JOIN private.token_display_keys k ON k.admin_id = b.admin_id AND k.display_key = p_display_key
  JOIN public.profiles o ON o.id = b.admin_id AND COALESCE(o.status::text,'active') = 'active'
  WHERE b.created_at > now() - interval '18 hours'
    AND COALESCE(b.is_deleted, false) = false
    AND b.kitchen_status::text IN ('pending','preparing','ready')
    AND COALESCE(b.service_status::text, '') NOT IN ('completed','rejected')
  ORDER BY b.created_at ASC
  LIMIT 100;
$$;

-- 4. Order number no longer reveals other shops' daily volume
CREATE OR REPLACE FUNCTION public.get_next_remote_order_number(p_admin_id uuid, p_branch_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_count integer; v_day date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF p_admin_id IS NULL OR public.get_my_admin_id() IS DISTINCT FROM p_admin_id THEN
    -- Public callers get an opaque reference, not a count
    RETURN 'RO-' || to_char(v_day,'YYYYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text),1,6));
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('remote_order_no:' || p_admin_id::text || ':' || COALESCE(p_branch_id::text, '-')));
  SELECT COUNT(*) + 1 INTO v_count FROM public.remote_orders
  WHERE admin_id = p_admin_id AND branch_id IS NOT DISTINCT FROM p_branch_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_day;
  RETURN 'RO-' || to_char(v_day,'YYYYMMDD') || '-' || LPAD(v_count::text, 4, '0');
END; $$;

-- 5. Table status changes only by the shop's own staff
CREATE OR REPLACE FUNCTION public.public_update_table_status(p_admin_id uuid, p_table_no text, p_status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF p_status NOT IN ('available','occupied','billed') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  IF p_admin_id IS NULL OR public.get_my_admin_id() IS DISTINCT FROM p_admin_id THEN RAISE EXCEPTION 'Not authorised'; END IF;
  UPDATE public.tables t SET status = p_status
  WHERE t.admin_id = p_admin_id AND t.table_number = p_table_no
    AND public.has_branch_write_access(t.admin_id, t.branch_id);
END; $$;
REVOKE EXECUTE ON FUNCTION public.public_update_table_status(uuid,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.public_update_table_status(uuid,text,text) TO authenticated;

-- 6. Public checkout may add a new customer but never overwrite an existing one
CREATE OR REPLACE FUNCTION public.public_upsert_customer(p_admin_id uuid, p_branch_id uuid, p_phone text, p_name text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_phone text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  v_name text := left(trim(coalesce(p_name,'')), 100);
BEGIN
  IF p_admin_id IS NULL OR length(v_phone) < 7 OR length(v_phone) > 15 THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM public.customers WHERE admin_id = p_admin_id AND phone = v_phone) THEN RETURN; END IF;
  INSERT INTO public.customers (admin_id, branch_id, phone, name, last_visit, created_at, updated_at)
  VALUES (p_admin_id, p_branch_id, v_phone, NULLIF(v_name,''), now(), now(), now())
  ON CONFLICT DO NOTHING;
END; $$;

-- 7. Login status check only for yourself
CREATE OR REPLACE FUNCTION public.is_user_allowed_to_login(p_user_id uuid)
RETURNS TABLE(allowed boolean, reason text) LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_user_status text; v_user_role text; v_admin_id uuid; v_admin_status text;
BEGIN
  IF auth.uid() IS NULL OR (p_user_id IS DISTINCT FROM auth.uid() AND NOT public.is_super_admin()) THEN
    RETURN QUERY SELECT false, 'Not authorised'::text; RETURN;
  END IF;
  SELECT status, role, admin_id INTO v_user_status, v_user_role, v_admin_id FROM public.profiles WHERE user_id = p_user_id;
  IF v_user_status IS NULL THEN RETURN QUERY SELECT true, 'new_user'::text; RETURN; END IF;
  IF v_user_status = 'paused' THEN RETURN QUERY SELECT false, 'Account paused'::text; RETURN; END IF;
  IF v_user_status = 'deleted' THEN RETURN QUERY SELECT false, 'Account deleted'::text; RETURN; END IF;
  IF v_user_role = 'user' AND v_admin_id IS NOT NULL THEN
    SELECT status INTO v_admin_status FROM public.profiles WHERE id = v_admin_id;
    IF v_admin_status = 'paused' THEN RETURN QUERY SELECT false, 'Account paused by Super Admin'::text; RETURN; END IF;
    IF v_admin_status = 'deleted' THEN RETURN QUERY SELECT false, 'Parent admin account deleted'::text; RETURN; END IF;
  END IF;
  RETURN QUERY SELECT true, 'active'::text;
END; $$;
REVOKE EXECUTE ON FUNCTION public.is_user_allowed_to_login(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_user_allowed_to_login(uuid) TO authenticated;

-- 8 & 9. Patch purchase PIN check and negative-charge guard into existing functions
DO $do$
DECLARE d text; n text;
BEGIN
  d := pg_get_functiondef('public.create_purchase_transaction(uuid,text,date,text,jsonb)'::regprocedure);
  n := replace(d, $s$IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Not authorised'; END IF;$s$,
    $s$IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Not authorised'; END IF;
  IF NOT private.can_read_purchase_history(v_admin_id) THEN RAISE EXCEPTION 'Purchase PIN required'; END IF;$s$);
  IF n = d THEN RAISE EXCEPTION 'purchase patch anchor not found'; END IF;
  EXECUTE n;

  d := pg_get_functiondef('public.secure_create_bill(jsonb,jsonb)'::regprocedure);
  n := replace(d, $s$IF v_charge_amt IS NOT NULL THEN$s$,
    $s$IF v_charge_amt < 0 THEN RAISE EXCEPTION 'Additional charges cannot be negative'; END IF;
      IF v_charge_amt IS NOT NULL THEN$s$);
  IF n = d THEN RAISE EXCEPTION 'bill patch anchor not found'; END IF;
  EXECUTE n;
END $do$;