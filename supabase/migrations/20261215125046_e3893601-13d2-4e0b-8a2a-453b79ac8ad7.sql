-- 1. Shared branch check: assigned branch, or a single-location shop that has no branches to assign
CREATE OR REPLACE FUNCTION private.can_use_branch(p_admin uuid, p_branch uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(
    public.has_branch_write_access(p_admin, p_branch)
    OR (
      p_admin IS NOT NULL
      AND p_admin = public.get_my_admin_id()
      AND NOT EXISTS (SELECT 1 FROM public.branches b WHERE b.admin_id = p_admin)
    ), false)
$$;
REVOKE ALL ON FUNCTION private.can_use_branch(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_use_branch(uuid, uuid) TO authenticated, service_role;

-- 2. Paused platform administrators lose write access
CREATE OR REPLACE FUNCTION public.has_branch_write_access(target_admin_id uuid, target_branch_id uuid)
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
  IF coalesce(v_status, 'active') <> 'active' THEN RETURN FALSE; END IF;
  IF v_role = 'super_admin' THEN RETURN TRUE; END IF;
  IF v_role = 'user' AND coalesce(v_parent_status, 'active') <> 'active' THEN RETURN FALSE; END IF;

  IF target_admin_id IS NULL OR v_my_admin_id IS NULL THEN RETURN FALSE; END IF;
  IF target_admin_id <> v_my_admin_id THEN RETURN FALSE; END IF;

  IF v_role = 'admin' THEN RETURN TRUE; END IF;
  IF v_role = 'user' THEN
    IF target_branch_id IS NULL THEN RETURN FALSE; END IF;
    IF EXISTS (SELECT 1 FROM public.user_branches WHERE user_id = auth.uid() AND branch_id = target_branch_id) THEN RETURN TRUE; END IF;
  END IF;
  RETURN FALSE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND COALESCE((
    SELECT p.role::text IN ('admin','super_admin') AND COALESCE(p.status::text,'active') = 'active'
    FROM public.profiles p WHERE p.user_id = auth.uid() LIMIT 1), false);
$function$;

-- 3. Shifts can only be opened in a branch the cashier may work in
DROP POLICY IF EXISTS "Tenant members can open shifts" ON public.shifts;
CREATE POLICY "Tenant members can open shifts" ON public.shifts
  FOR INSERT TO authenticated
  WITH CHECK (admin_id = public.get_my_admin_id() AND private.can_use_branch(admin_id, branch_id));

-- 4. Bills can only be created in a branch the signed-in user may work in (covers every bill-creation path)
CREATE OR REPLACE FUNCTION public.guard_bill_branch_access()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF; -- trusted server jobs
  IF NOT private.can_use_branch(NEW.admin_id, NEW.branch_id) THEN
    RAISE EXCEPTION 'You are not assigned to this branch' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_bill_branch_access() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_guard_bill_branch_access ON public.bills;
CREATE TRIGGER trg_guard_bill_branch_access BEFORE INSERT ON public.bills
  FOR EACH ROW EXECUTE FUNCTION public.guard_bill_branch_access();

-- 5. Customer table orders are priced from the menu, never from the request
CREATE OR REPLACE FUNCTION public.enforce_table_order_pricing()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  e jsonb;
  v_items jsonb := '[]'::jsonb;
  v_item record;
  v_id text;
  v_bv numeric;
  v_qty numeric;
  v_line numeric;
  v_sub numeric := 0;
  v_tax numeric := 0;
  v_rate numeric;
  v_gst boolean := false;
  v_user uuid;
BEGIN
  -- Trusted server jobs and the shop's own active staff keep the prices they enter
  IF COALESCE(auth.role(), '') = 'service_role' THEN RETURN NEW; END IF;
  IF auth.uid() IS NOT NULL AND NEW.admin_id IS NOT NULL AND NEW.admin_id = public.get_my_admin_id() THEN
    RETURN NEW;
  END IF;

  IF NEW.items IS NULL OR jsonb_typeof(NEW.items) <> 'array' OR jsonb_array_length(NEW.items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;
  IF jsonb_array_length(NEW.items) > 60 THEN
    RAISE EXCEPTION 'Too many items in a single order';
  END IF;

  SELECT p.user_id INTO v_user FROM public.profiles p WHERE p.id = NEW.admin_id LIMIT 1;
  IF v_user IS NULL THEN RAISE EXCEPTION 'Shop not available'; END IF;

  v_gst := COALESCE(
    (SELECT s.gst_enabled FROM public.shop_settings s
      WHERE s.user_id = v_user AND NEW.branch_id IS NOT NULL AND s.branch_id = NEW.branch_id AND s.gst_enabled IS NOT NULL LIMIT 1),
    (SELECT s.gst_enabled FROM public.shop_settings s
      JOIN public.branches b ON b.id = s.branch_id AND b.admin_id = NEW.admin_id AND b.is_main
      WHERE s.user_id = v_user AND s.gst_enabled IS NOT NULL LIMIT 1),
    (SELECT s.gst_enabled FROM public.shop_settings s
      WHERE s.user_id = v_user ORDER BY s.branch_id NULLS LAST LIMIT 1),
    false);

  FOR e IN SELECT value FROM jsonb_array_elements(NEW.items) LOOP
    v_id := COALESCE(NULLIF(e->>'item_id', ''), e->>'id');
    IF v_id IS NULL OR v_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'An item in your cart is no longer available';
    END IF;

    SELECT i.id, i.name, i.price, i.base_value, i.tax_rate_id, i.is_tax_inclusive
      INTO v_item
      FROM public.items i
     WHERE i.id = v_id::uuid
       AND i.admin_id = NEW.admin_id
       AND i.is_active = true
       AND COALESCE(i.is_saleable, true) = true;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'An item in your cart is no longer available';
    END IF;

    v_bv := COALESCE(NULLIF(v_item.base_value, 0), 1);
    BEGIN
      v_qty := NULLIF(e->>'quantity', '')::numeric;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END;
    IF v_qty IS NULL OR v_qty <= 0 OR v_qty / v_bv > 200 THEN
      RAISE EXCEPTION 'Invalid item quantity';
    END IF;

    v_line := round(COALESCE(v_item.price, 0) * v_qty / v_bv, 2);
    v_sub := v_sub + v_line;

    IF v_gst AND v_item.tax_rate_id IS NOT NULL AND v_item.is_tax_inclusive IS NOT DISTINCT FROM false THEN
      v_rate := NULL;
      SELECT COALESCE(t.rate, 0) + COALESCE(t.cess_rate, 0) INTO v_rate
        FROM public.tax_rates t
       WHERE t.id = v_item.tax_rate_id AND t.admin_id = v_user AND t.is_active = true;
      IF v_rate IS NOT NULL THEN
        v_tax := v_tax + (v_line * v_rate / 100);
      END IF;
    END IF;

    v_items := v_items || jsonb_build_array(
      (e - 'selected_modifiers' - 'customization_string' - 'price_adjustment') || jsonb_build_object(
        'id', v_item.id,
        'item_id', v_item.id,
        'name', v_item.name,
        'price', v_item.price,
        'quantity', v_qty,
        'base_value', v_bv,
        'total', v_line,
        'selected_modifiers', '[]'::jsonb,
        'instructions', left(COALESCE(e->>'instructions', ''), 300)
      )
    );
  END LOOP;

  NEW.items := v_items;
  NEW.total_amount := round(v_sub + v_tax, 2);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_table_order_pricing() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_enforce_table_order_pricing ON public.table_orders;
CREATE TRIGGER trg_enforce_table_order_pricing BEFORE INSERT ON public.table_orders
  FOR EACH ROW EXECUTE FUNCTION public.enforce_table_order_pricing();

-- 6. Copying a menu between branches needs Items access and both branches
CREATE OR REPLACE FUNCTION public.copy_items_to_branch(p_source_branch_id uuid, p_target_branch_id uuid, p_item_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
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
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF NOT public.is_super_admin() THEN
    IF v_admin_id IS DISTINCT FROM public.get_my_admin_id()
       OR NOT public.has_branch_read_access(v_admin_id, p_source_branch_id)
       OR NOT public.has_branch_write_access(v_admin_id, p_target_branch_id)
       OR NOT public.has_page_permission(auth.uid(), 'items') THEN
      RAISE EXCEPTION 'Not authorized';
    END IF;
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

-- 7. Purchase returns need Purchases access and every affected branch
CREATE OR REPLACE FUNCTION public.create_purchase_return(p_purchase_id uuid, p_supplier_id uuid, p_return_date date, p_reason text, p_notes text, p_lines jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := public.get_my_admin_id();
  v_user uuid := auth.uid();
  v_return_id uuid;
  v_no text;
  v_seq int;
  v_line jsonb;
  v_qty numeric;
  v_rate numeric;
  v_total numeric := 0;
  v_line_total numeric;
  v_item_id uuid;
  v_branch_id uuid;
  v_new_stock numeric;
BEGIN
  IF v_admin IS NULL THEN RAISE EXCEPTION 'Not authorised'; END IF;
  IF v_user IS NULL OR public.is_super_admin() THEN RAISE EXCEPTION 'Not authorised'; END IF;
  IF NOT public.has_page_permission(v_user, 'purchases') THEN
    RAISE EXCEPTION 'Not authorised to record purchase returns';
  END IF;
  IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.suppliers s WHERE s.id=p_supplier_id AND s.admin_id=v_admin) THEN RAISE EXCEPTION 'Supplier not found'; END IF;
  IF p_purchase_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.purchases p WHERE p.id=p_purchase_id AND p.admin_id=v_admin) THEN RAISE EXCEPTION 'Purchase not found'; END IF;

  -- Every branch whose stock will be reduced must be one the caller can manage
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(p_lines,'[]'::jsonb)) l
    WHERE NOT private.can_use_branch(v_admin, NULLIF(l->>'branch_id','')::uuid)
  ) THEN
    RAISE EXCEPTION 'Not authorised for one of the selected branches';
  END IF;

  SELECT COALESCE(MAX(CAST(SUBSTRING(return_no FROM 5) AS INTEGER)),0)+1
    INTO v_seq FROM public.purchase_returns
    WHERE admin_id = v_admin AND return_no LIKE 'PRT-%';
  v_no := 'PRT-' || LPAD(v_seq::text, 6, '0');

  INSERT INTO public.purchase_returns(admin_id, return_no, purchase_id, supplier_id, return_date, reason, notes, created_by)
    VALUES (v_admin, v_no, p_purchase_id, p_supplier_id, COALESCE(p_return_date, CURRENT_DATE), p_reason, p_notes, v_user)
    RETURNING id INTO v_return_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_lines)
  LOOP
    v_qty := COALESCE((v_line->>'quantity')::numeric, 0);
    v_rate := COALESCE((v_line->>'rate')::numeric, 0);
    v_item_id := NULLIF(v_line->>'item_id','')::uuid;
    v_branch_id := NULLIF(v_line->>'branch_id','')::uuid;
    IF v_qty <= 0 THEN CONTINUE; END IF;
    v_line_total := v_qty * v_rate;
    v_total := v_total + v_line_total;

    INSERT INTO public.purchase_return_items(return_id, admin_id, branch_id, item_id, item_name, unit, quantity, rate, total)
      VALUES (v_return_id, v_admin, v_branch_id, v_item_id, v_line->>'item_name', v_line->>'unit', v_qty, v_rate, v_line_total);

    IF v_item_id IS NOT NULL THEN
      v_new_stock := NULL;
      UPDATE public.items
        SET stock_quantity = COALESCE(stock_quantity,0) - v_qty
        WHERE id = v_item_id AND admin_id = v_admin AND branch_id = v_branch_id
        RETURNING stock_quantity INTO v_new_stock;
      IF v_new_stock IS NOT NULL THEN
        INSERT INTO public.stock_ledger(admin_id, branch_id, item_id, change_qty, balance_after, source_type, source_id, reason, notes, created_by)
          VALUES (v_admin, v_branch_id, v_item_id, -v_qty, v_new_stock, 'purchase_return', v_return_id, COALESCE(p_reason,'return'), v_no, v_user);
      END IF;
    END IF;
  END LOOP;

  UPDATE public.purchase_returns SET total_amount = v_total WHERE id = v_return_id;
  RETURN jsonb_build_object('id', v_return_id, 'return_no', v_no, 'total', v_total);
END $function$;

-- 8. The report PIN applies to the shop owner too
CREATE OR REPLACE FUNCTION public.can_read_report_bills(p_admin_id uuid, p_branch_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
 SELECT coalesce(
 p_admin_id=public.get_user_admin_id()
 AND public.has_branch_read_access(p_admin_id,p_branch_id)
 AND public.has_page_permission(auth.uid(),'reports')
 AND (
   NOT EXISTS(SELECT 1 FROM private.report_pins rp WHERE rp.admin_id=p_admin_id)
   OR EXISTS(SELECT 1 FROM private.report_pin_unlocks u WHERE u.user_id=auth.uid() AND u.expires_at>now() AND u.scope_key IN ('all',coalesce(p_branch_id::text,'all')))
 ),false)
$function$;