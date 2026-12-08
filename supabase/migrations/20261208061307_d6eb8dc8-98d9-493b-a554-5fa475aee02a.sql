-- 0. Self-test: a trigger WHEN (current_user ...) must block direct writes but not SECURITY DEFINER writers.
DO $$
BEGIN
  CREATE TEMP TABLE _zp_when_test(x int) ON COMMIT DROP;
  GRANT ALL ON _zp_when_test TO authenticated;
  CREATE OR REPLACE FUNCTION pg_temp._zp_block() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''zp_blocked''; END';
  CREATE TRIGGER _zp_t BEFORE INSERT ON _zp_when_test FOR EACH ROW
    WHEN (current_user IN ('authenticated','anon')) EXECUTE FUNCTION pg_temp._zp_block();
  CREATE OR REPLACE FUNCTION pg_temp._zp_def() RETURNS void LANGUAGE sql SECURITY DEFINER AS 'INSERT INTO _zp_when_test VALUES (1)';
  GRANT EXECUTE ON FUNCTION pg_temp._zp_def() TO authenticated;
  SET LOCAL ROLE authenticated;
  PERFORM pg_temp._zp_def();
  BEGIN
    INSERT INTO _zp_when_test VALUES (2);
    RAISE EXCEPTION 'self-test failed: direct write was not blocked';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'zp_blocked' THEN RESET ROLE; RAISE; END IF;
  END;
  RESET ROLE;
END $$;

-- 1. Paused platform administrators lose platform-administrator rights.
CREATE OR REPLACE FUNCTION public.is_super_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND COALESCE((
    SELECT p.role::text = 'super_admin' AND COALESCE(p.status::text, 'active') = 'active'
    FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1), false)
$function$;

CREATE OR REPLACE FUNCTION public.get_my_admin_id()
 RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT COALESCE(p.admin_id, p.id)
  FROM public.profiles p
  LEFT JOIN public.profiles a ON a.id = p.admin_id
  WHERE p.user_id = auth.uid()
    AND COALESCE(p.status::text,'active') = 'active'
    AND (p.admin_id IS NULL OR COALESCE(a.status::text,'active') = 'active')
  LIMIT 1;
$function$;

-- 2. Linked logins must be verified identities of the caller.
CREATE OR REPLACE FUNCTION public.link_auth_provider(p_provider text, p_provider_uid text, p_metadata jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id UUID;
  v_existing_profile UUID;
  v_result UUID;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  SELECT id INTO v_profile_id FROM profiles WHERE user_id = auth.uid();
  IF v_profile_id IS NULL THEN RAISE EXCEPTION 'Profile not found for current user'; END IF;
  IF p_provider IS NULL OR p_provider_uid IS NULL OR btrim(p_provider_uid) = '' THEN
    RAISE EXCEPTION 'Login details are required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM auth.identities i JOIN auth.users u ON u.id = i.user_id
    WHERE i.user_id = auth.uid() AND i.provider = p_provider
      AND CASE
        WHEN p_provider = 'email' THEN u.email_confirmed_at IS NOT NULL AND lower(p_provider_uid) = lower(u.email)
        WHEN p_provider = 'phone' THEN u.phone_confirmed_at IS NOT NULL AND p_provider_uid = u.phone
        ELSE p_provider_uid IN (i.provider_id, i.identity_data->>'sub')
      END
  ) THEN
    RAISE EXCEPTION 'This login is not verified for your account';
  END IF;

  SELECT profile_id INTO v_existing_profile FROM auth_providers
  WHERE provider = p_provider AND provider_uid = p_provider_uid;
  IF v_existing_profile IS NOT NULL AND v_existing_profile != v_profile_id THEN
    RAISE EXCEPTION 'This % account is already linked to a different user', p_provider;
  END IF;

  INSERT INTO auth_providers (profile_id, provider, provider_uid, metadata, last_used_at)
  VALUES (v_profile_id, p_provider, p_provider_uid, p_metadata, now())
  ON CONFLICT (provider, provider_uid)
  DO UPDATE SET metadata = COALESCE(EXCLUDED.metadata, auth_providers.metadata), last_used_at = now()
  RETURNING id INTO v_result;

  RETURN jsonb_build_object('success', true, 'id', v_result, 'provider', p_provider, 'provider_uid', p_provider_uid);
END;
$function$;

-- Direct writes to linked logins are not allowed; linking/unlinking goes through the checked functions.
DROP POLICY IF EXISTS "Users can manage own linked providers" ON public.auth_providers;

-- 3. Copying items: a caller without a profile must be refused (NULL no longer passes).
CREATE OR REPLACE FUNCTION public.copy_items_to_branch(p_source_branch_id uuid, p_target_branch_id uuid, p_item_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_admin_id uuid;
  v_target_admin uuid;
  v_count int := 0;
BEGIN
  SELECT admin_id INTO v_admin_id FROM public.branches WHERE id = p_source_branch_id;
  SELECT admin_id INTO v_target_admin FROM public.branches WHERE id = p_target_branch_id;

  IF v_admin_id IS NULL OR v_target_admin IS NULL THEN
    RAISE EXCEPTION 'Source or target branch not found';
  END IF;
  IF v_admin_id <> v_target_admin THEN
    RAISE EXCEPTION 'Branches belong to different admins';
  END IF;
  IF auth.uid() IS NULL OR NOT COALESCE(is_super_admin() OR v_admin_id = get_user_admin_id(), false) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  INSERT INTO public.items (
    name, description, category, price, purchase_rate, image_url, video_url, media_type,
    unit, base_value, quantity_step, hsn_code, tax_rate_id, is_tax_inclusive,
    is_active, unlimited_stock, minimum_stock_alert, display_order,
    admin_id, branch_id, stock_quantity
  )
  SELECT
    name, description, category, price, purchase_rate, image_url, video_url, media_type,
    unit, base_value, quantity_step, hsn_code, tax_rate_id, is_tax_inclusive,
    is_active, unlimited_stock, minimum_stock_alert, display_order,
    admin_id, p_target_branch_id, 0
  FROM public.items src
  WHERE src.branch_id = p_source_branch_id
    AND (p_item_ids IS NULL OR src.id = ANY(p_item_ids))
    AND NOT EXISTS (
      SELECT 1 FROM public.items t
      WHERE t.branch_id = p_target_branch_id
        AND LOWER(t.name) = LOWER(src.name)
    );

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;

-- 4. Account status cannot be changed by the account itself.
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role THEN RAISE EXCEPTION 'Changing account role is not permitted'; END IF;
  IF NEW.admin_id IS DISTINCT FROM OLD.admin_id THEN RAISE EXCEPTION 'Changing account owner is not permitted'; END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Changing linked login is not permitted'; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Changing profile identity is not permitted'; END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.user_id = auth.uid() THEN
      RAISE EXCEPTION 'You cannot change your own account status';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles me
      WHERE me.user_id = auth.uid() AND me.role = 'admin'
        AND COALESCE(me.status::text, 'active') = 'active'
        AND me.id = OLD.admin_id
    ) THEN
      RAISE EXCEPTION 'Only the shop owner can change a staff account status';
    END IF;
  END IF;
  IF NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
     OR NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan
     OR NEW.subscription_end_date IS DISTINCT FROM OLD.subscription_end_date
     OR NEW.subscription_amount IS DISTINCT FROM OLD.subscription_amount
     OR NEW.force_logout IS DISTINCT FROM OLD.force_logout
     OR NEW.force_logout_reason IS DISTINCT FROM OLD.force_logout_reason
     OR NEW.client_permissions IS DISTINCT FROM OLD.client_permissions
     OR NEW.max_branches IS DISTINCT FROM OLD.max_branches
     OR NEW.max_sub_users IS DISTINCT FROM OLD.max_sub_users
     OR NEW.item_limit IS DISTINCT FROM OLD.item_limit THEN
    RAISE EXCEPTION 'Subscription and plan settings can only be changed by the platform administrator';
  END IF;
  RETURN NEW;
END;
$function$;

-- 5. Extra charges: never negative, and only the owner or staff with Settings access may change them.
ALTER TABLE public.additional_charges
  ADD CONSTRAINT additional_charges_amount_non_negative CHECK (amount >= 0);

DROP POLICY IF EXISTS additional_charges_modify ON public.additional_charges;
CREATE POLICY additional_charges_modify ON public.additional_charges
  FOR ALL TO authenticated
  USING (has_branch_write_access(admin_id, branch_id)
         AND (is_admin_or_super() OR has_page_permission(auth.uid(), 'settings')))
  WITH CHECK (has_branch_write_access(admin_id, branch_id)
         AND (is_admin_or_super() OR has_page_permission(auth.uid(), 'settings')));

-- 6. Recent bills are readable only by staff whose screens need them.
CREATE OR REPLACE FUNCTION public.can_read_recent_bills()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.role::text IN ('admin','super_admin'))
    OR EXISTS (
      SELECT 1 FROM public.user_permissions up
      WHERE up.user_id = auth.uid() AND up.has_access = true
        AND up.page_name IN ('billing','calci_billing','tableBilling','tables','kitchen','serviceArea',
                             'waiterCompanion','reports','analytics','dashboard','customers',
                             'customerDisplay','onlineOrders','expenses','stock'))
  )
$function$;
REVOKE ALL ON FUNCTION public.can_read_recent_bills() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_recent_bills() TO authenticated, service_role;

DROP POLICY IF EXISTS bills_select ON public.bills;
CREATE POLICY bills_select ON public.bills
  FOR SELECT TO authenticated
  USING (has_branch_read_access(admin_id, branch_id) AND (
    created_by = auth.uid()
    OR (created_at >= (now() - '2 days'::interval) AND (SELECT public.can_read_recent_bills()))
    OR can_read_report_bills(admin_id, branch_id)));

-- 7. Staff cannot set bill money fields or bill lines by writing to the tables directly.
CREATE OR REPLACE FUNCTION public.guard_staff_direct_bill_write()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_role text;
BEGIN
  SELECT role::text INTO v_role FROM public.profiles WHERE user_id = auth.uid();
  IF v_role IS DISTINCT FROM 'user' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Bills must be saved through checkout';
  END IF;
  IF NEW.total_amount IS DISTINCT FROM OLD.total_amount
     OR NEW.discount IS DISTINCT FROM OLD.discount
     OR NEW.additional_charges IS DISTINCT FROM OLD.additional_charges
     OR NEW.total_tax IS DISTINCT FROM OLD.total_tax
     OR NEW.round_off IS DISTINCT FROM OLD.round_off
     OR NEW.admin_id IS DISTINCT FROM OLD.admin_id
     OR NEW.branch_id IS DISTINCT FROM OLD.branch_id THEN
    RAISE EXCEPTION 'Bill amounts can only be changed through the bill edit screen';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_staff_direct_bill_write ON public.bills;
CREATE TRIGGER trg_guard_staff_direct_bill_write
  BEFORE INSERT OR UPDATE ON public.bills
  FOR EACH ROW WHEN (current_user IN ('authenticated','anon'))
  EXECUTE FUNCTION public.guard_staff_direct_bill_write();

CREATE OR REPLACE FUNCTION public.guard_staff_direct_bill_item_write()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_role text;
BEGIN
  SELECT role::text INTO v_role FROM public.profiles WHERE user_id = auth.uid();
  IF v_role = 'user' THEN
    RAISE EXCEPTION 'Bill lines can only be changed through checkout or the bill edit screen';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_guard_staff_direct_bill_item_write ON public.bill_items;
CREATE TRIGGER trg_guard_staff_direct_bill_item_write
  BEFORE INSERT OR UPDATE OR DELETE ON public.bill_items
  FOR EACH ROW WHEN (current_user IN ('authenticated','anon'))
  EXECUTE FUNCTION public.guard_staff_direct_bill_item_write();

-- One checked, all-or-nothing step for editing a saved bill.
CREATE OR REPLACE FUNCTION public.secure_update_bill(p_bill_id uuid, p_bill jsonb, p_items jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_bill public.bills%ROWTYPE;
  v_role text;
  v_is_staff boolean;
  v_item jsonb;
  v_item_id uuid;
  v_qty numeric;
  v_price numeric;
  v_total numeric;
  v_db_price numeric;
  v_db_zomato numeric;
  v_db_swiggy numeric;
  v_db_base numeric;
  v_old_price numeric;
  v_floor numeric;
  v_hh numeric := 0;
  v_sum numeric := 0;
  v_discount numeric;
  v_new_total numeric;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;

  SELECT * INTO v_bill FROM public.bills WHERE id = p_bill_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Bill not found'; END IF;
  IF NOT COALESCE(public.has_branch_write_access(v_bill.admin_id, v_bill.branch_id), false) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT role::text INTO v_role FROM public.profiles WHERE user_id = auth.uid();
  v_is_staff := (v_role IS DISTINCT FROM 'admin' AND v_role IS DISTINCT FROM 'super_admin');

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;

  v_discount := COALESCE((p_bill->>'discount')::numeric, 0);
  v_new_total := (p_bill->>'total_amount')::numeric;
  IF v_new_total IS NULL OR v_new_total < 0 OR v_discount < 0 THEN
    RAISE EXCEPTION 'Invalid bill amount';
  END IF;

  SELECT LEAST(GREATEST(COALESCE(MAX(h.discount_percent), 0), 0), 100) INTO v_hh
  FROM public.happy_hours h
  WHERE h.admin_id = v_bill.admin_id AND COALESCE(h.is_active, true);

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_id := NULLIF(v_item->>'item_id', '')::uuid;
    v_qty := (v_item->>'quantity')::numeric;
    v_price := (v_item->>'price')::numeric;
    v_total := (v_item->>'total')::numeric;
    IF v_qty IS NULL OR v_qty <= 0 OR v_price IS NULL OR v_price < 0 OR v_total IS NULL OR v_total < 0 THEN
      RAISE EXCEPTION 'Invalid bill line';
    END IF;

    IF v_item_id IS NOT NULL THEN
      v_db_price := NULL;
      SELECT i.price, i.price_zomato, i.price_swiggy, COALESCE(NULLIF(i.base_value, 0), 1)
        INTO v_db_price, v_db_zomato, v_db_swiggy, v_db_base
      FROM public.items i WHERE i.id = v_item_id AND i.admin_id = v_bill.admin_id;
      IF v_db_price IS NULL THEN
        RAISE EXCEPTION 'Item is not on this shop''s menu';
      END IF;

      IF v_is_staff THEN
        -- Staff may not go below the menu price (allowing happy-hour and the price already on this bill).
        SELECT MIN(bi.price) INTO v_old_price FROM public.bill_items bi
        WHERE bi.bill_id = p_bill_id AND bi.item_id = v_item_id;
        v_floor := LEAST(v_db_price, COALESCE(v_db_zomato, v_db_price), COALESCE(v_db_swiggy, v_db_price)) * (1 - v_hh / 100);
        v_floor := LEAST(v_floor, COALESCE(v_old_price, v_floor));
        IF v_price < v_floor - 0.01 OR v_total < (v_qty / v_db_base) * v_floor - 1 THEN
          RAISE EXCEPTION 'Price is below the menu price for an item on this bill';
        END IF;
      END IF;
    END IF;

    v_sum := v_sum + v_total;
  END LOOP;

  IF v_is_staff AND v_new_total < v_sum - v_discount - 1 THEN
    RAISE EXCEPTION 'Bill total does not match its items';
  END IF;

  DELETE FROM public.bill_items WHERE bill_id = p_bill_id;

  INSERT INTO public.bill_items (
    bill_id, item_id, quantity, price, total, billing_type, item_name_override,
    tax_rate_snapshot, tax_rate, hsn_code, tax_type, taxable_amount, tax_amount
  )
  SELECT
    p_bill_id,
    NULLIF(e->>'item_id', '')::uuid,
    (e->>'quantity')::numeric,
    (e->>'price')::numeric,
    (e->>'total')::numeric,
    COALESCE(e->>'billing_type', 'pos'),
    e->>'item_name_override',
    (e->>'tax_rate_snapshot')::numeric,
    COALESCE((e->>'tax_rate')::numeric, 0),
    e->>'hsn_code',
    COALESCE(e->>'tax_type', 'inclusive'),
    COALESCE((e->>'taxable_amount')::numeric, 0),
    COALESCE((e->>'tax_amount')::numeric, 0)
  FROM jsonb_array_elements(p_items) AS e;

  UPDATE public.bills SET
    total_amount = v_new_total,
    discount = v_discount,
    payment_mode = COALESCE((p_bill->>'payment_mode')::payment_method, payment_mode),
    is_edited = true,
    tax_summary = CASE WHEN p_bill ? 'tax_summary' THEN p_bill->'tax_summary' ELSE tax_summary END,
    total_tax = CASE WHEN p_bill ? 'total_tax' THEN (p_bill->>'total_tax')::numeric ELSE total_tax END
  WHERE id = p_bill_id;

  RETURN jsonb_build_object('success', true, 'bill_id', p_bill_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.secure_update_bill(uuid, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.secure_update_bill(uuid, jsonb, jsonb) TO authenticated, service_role;