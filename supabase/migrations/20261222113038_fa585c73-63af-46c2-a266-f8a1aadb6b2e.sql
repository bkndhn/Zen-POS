-- Purchase PIN: the shop-wide ('all') PIN guards purchase records for everyone, the owner included.
CREATE OR REPLACE FUNCTION private.can_read_purchase_history(p_admin_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
 SELECT coalesce(
   auth.uid() IS NOT NULL
   AND NOT public.is_super_admin()
   AND p_admin_id = public.get_user_admin_id()
   AND (
     NOT EXISTS (SELECT 1 FROM private.report_pins rp WHERE rp.admin_id = p_admin_id AND rp.scope_key = 'all')
     OR EXISTS (SELECT 1 FROM private.report_pin_unlocks u
                WHERE u.user_id = auth.uid() AND u.expires_at > now() AND u.scope_key = 'all')
   ), false);
$function$;

-- Online-menu customers: only for a phone number that has just placed an order with that shop.
CREATE OR REPLACE FUNCTION public.public_upsert_customer(p_admin_id uuid, p_branch_id uuid, p_phone text, p_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_phone text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  v_name text := left(trim(coalesce(p_name,'')), 100);
  v_found boolean := false;
  v_branch uuid;
  v_order_name text;
BEGIN
  IF p_admin_id IS NULL OR length(v_phone) < 7 OR length(v_phone) > 15 THEN RETURN; END IF;

  SELECT true, o.branch_id, left(trim(coalesce(o.customer_name,'')), 100)
    INTO v_found, v_branch, v_order_name
  FROM public.remote_orders o
  WHERE o.admin_id = p_admin_id
    AND o.created_at > now() - interval '30 minutes'
    AND regexp_replace(coalesce(o.customer_phone,''), '\D', '', 'g') = v_phone
  ORDER BY o.created_at DESC
  LIMIT 1;
  IF NOT coalesce(v_found, false) THEN RETURN; END IF;

  IF EXISTS (SELECT 1 FROM public.customers WHERE admin_id = p_admin_id AND phone = v_phone) THEN RETURN; END IF;
  INSERT INTO public.customers (admin_id, branch_id, phone, name, last_visit, created_at, updated_at)
  VALUES (p_admin_id, v_branch, v_phone, NULLIF(coalesce(NULLIF(v_order_name,''), v_name),''), now(), now(), now())
  ON CONFLICT DO NOTHING;
END; $function$;

-- Add server-side permission / PIN checks to existing functions without altering the rest of their logic.
DO $do$
DECLARE
  d text;
  a text;
  n int;
BEGIN
  -- 1. Recording a purchase needs the Purchases permission.
  d := pg_get_functiondef('public.create_purchase_transaction(uuid,text,date,text,jsonb)'::regprocedure);
  a := $a$IF NOT private.can_read_purchase_history(v_admin_id) THEN RAISE EXCEPTION 'Purchase PIN required'; END IF;$a$;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  IF n <> 1 THEN RAISE EXCEPTION 'create_purchase_transaction anchor found % times', n; END IF;
  EXECUTE replace(d, a,
    $r$IF v_user IS NULL OR public.is_super_admin() OR NOT public.has_page_permission(v_user, 'purchases') THEN RAISE EXCEPTION 'Not authorised to record purchases'; END IF;
  $r$ || a);

  -- 2. Recording a purchase return needs the purchase PIN.
  d := pg_get_functiondef('public.create_purchase_return(uuid,uuid,date,text,text,jsonb)'::regprocedure);
  a := $a$IF p_supplier_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.suppliers s WHERE s.id=p_supplier_id AND s.admin_id=v_admin) THEN$a$;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  IF n <> 1 THEN RAISE EXCEPTION 'create_purchase_return anchor found % times', n; END IF;
  EXECUTE replace(d, a,
    $r$IF NOT private.can_read_purchase_history(v_admin) THEN RAISE EXCEPTION 'Purchase PIN required'; END IF;
  $r$ || a);

  -- 3. Voiding a purchase needs the Purchases permission, the PIN and access to its branches.
  d := pg_get_functiondef('public.void_purchase_transaction(uuid,text)'::regprocedure);
  a := $a$IF v_admin_id IS NULL THEN RAISE EXCEPTION 'Not authorised'; END IF;$a$;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  IF n <> 1 THEN RAISE EXCEPTION 'void_purchase_transaction anchor found % times', n; END IF;
  d := replace(d, a, a || $r$
  IF v_user IS NULL OR public.is_super_admin() OR NOT public.has_page_permission(v_user, 'purchases') THEN RAISE EXCEPTION 'Not authorised to void purchases'; END IF;
  IF NOT private.can_read_purchase_history(v_admin_id) THEN RAISE EXCEPTION 'Purchase PIN required'; END IF;$r$);
  a := $a$IF COALESCE(v_purchase.status,'active') = 'void' THEN$a$;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  IF n <> 1 THEN RAISE EXCEPTION 'void_purchase_transaction status anchor found % times', n; END IF;
  EXECUTE replace(d, a, $r$IF EXISTS (
    SELECT 1 FROM public.purchase_distributions pd
    JOIN public.purchase_items pi ON pi.id = pd.purchase_item_id
    WHERE pi.purchase_id = p_purchase_id AND pd.admin_id = v_admin_id
      AND NOT private.can_use_branch(v_admin_id, pd.branch_id)
  ) THEN RAISE EXCEPTION 'Not authorised for one of the branches on this purchase'; END IF;
  $r$ || a);

  -- 4. Staff can save a bill only with a billing permission.
  d := pg_get_functiondef('public.secure_create_bill(jsonb,jsonb)'::regprocedure);
  a := $a$v_is_staff := (v_caller_role = 'user');$a$;
  n := (length(d) - length(replace(d, a, ''))) / length(a);
  IF n <> 1 THEN RAISE EXCEPTION 'secure_create_bill anchor found % times', n; END IF;
  EXECUTE replace(d, a, a || $r$

  IF v_caller_role IS DISTINCT FROM 'admin' AND NOT (
       public.has_page_permission(auth.uid(), 'billing')
    OR public.has_page_permission(auth.uid(), 'tableBilling')
    OR public.has_page_permission(auth.uid(), 'onlineOrders')
  ) THEN
    RAISE EXCEPTION 'Not authorised to create bills';
  END IF;$r$);
END
$do$;