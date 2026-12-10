-- Operational (non-financial) readers for order screens.
-- Additive only: lets kitchen/service/token/stock screens stop reading public.bills directly,
-- so sales access on bills can later be limited without blanking those screens.

CREATE OR REPLACE FUNCTION public.get_kitchen_bills(p_date date, p_branch_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(t.doc ORDER BY t.created_at DESC), '[]'::jsonb)
  FROM (
    SELECT b.created_at,
      jsonb_build_object(
        'id', b.id, 'bill_no', b.bill_no, 'created_at', b.created_at,
        'kitchen_status', b.kitchen_status, 'service_status', b.service_status,
        'table_no', b.table_no, 'order_type', b.order_type, 'eta_minutes', b.eta_minutes,
        'bill_items', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', bi.id, 'quantity', bi.quantity,
            'items', CASE WHEN i.id IS NULL THEN NULL ELSE jsonb_build_object(
              'id', i.id, 'name', i.name, 'unit', i.unit, 'base_value', i.base_value,
              'cooking_time_mins', i.cooking_time_mins) END
          ) ORDER BY bi.created_at, bi.id)
          FROM public.bill_items bi
          LEFT JOIN public.items i ON i.id = bi.item_id
          WHERE bi.bill_id = b.id), '[]'::jsonb)
      ) AS doc
    FROM public.bills b
    WHERE auth.uid() IS NOT NULL
      AND b.admin_id = public.get_my_admin_id()
      AND b.date = p_date
      AND COALESCE(b.is_deleted, false) = false
      AND b.kitchen_status IN ('pending', 'preparing', 'ready')
      AND b.service_status NOT IN ('completed', 'rejected')
      AND (p_branch_id IS NULL OR b.branch_id = p_branch_id)
      AND public.has_branch_read_access(b.admin_id, b.branch_id)
  ) t
$$;

CREATE OR REPLACE FUNCTION public.get_service_bills(p_date date, p_branch_id uuid DEFAULT NULL, p_recent_since timestamptz DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'active', COALESCE((
      SELECT jsonb_agg(t.doc ORDER BY t.created_at DESC)
      FROM (
        SELECT b.created_at,
          jsonb_build_object(
            'id', b.id, 'bill_no', b.bill_no, 'date', b.date, 'created_at', b.created_at,
            'service_status', b.service_status, 'kitchen_status', b.kitchen_status,
            'status_updated_at', b.status_updated_at, 'table_no', b.table_no, 'order_type', b.order_type,
            'bill_items', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', bi.id, 'quantity', bi.quantity,
                'items', CASE WHEN i.id IS NULL THEN NULL ELSE jsonb_build_object(
                  'id', i.id, 'name', i.name, 'unit', i.unit, 'base_value', i.base_value) END
              ) ORDER BY bi.created_at, bi.id)
              FROM public.bill_items bi
              LEFT JOIN public.items i ON i.id = bi.item_id
              WHERE bi.bill_id = b.id), '[]'::jsonb)
          ) AS doc
        FROM public.bills b
        WHERE auth.uid() IS NOT NULL
          AND b.admin_id = public.get_my_admin_id()
          AND b.date = p_date
          AND COALESCE(b.is_deleted, false) = false
          AND b.service_status IN ('pending', 'ready', 'preparing')
          AND (p_branch_id IS NULL OR b.branch_id = p_branch_id)
          AND public.has_branch_read_access(b.admin_id, b.branch_id)
      ) t), '[]'::jsonb),
    'recent', COALESCE((
      SELECT jsonb_agg(r.doc ORDER BY r.status_updated_at DESC)
      FROM (
        SELECT b.status_updated_at,
          jsonb_build_object('id', b.id, 'bill_no', b.bill_no, 'service_status', b.service_status,
                             'status_updated_at', b.status_updated_at) AS doc
        FROM public.bills b
        WHERE auth.uid() IS NOT NULL
          AND b.admin_id = public.get_my_admin_id()
          AND b.date = p_date
          AND b.service_status IN ('completed', 'rejected')
          AND b.status_updated_at >= COALESCE(p_recent_since, now() - interval '5 minutes')
          AND public.has_branch_read_access(b.admin_id, b.branch_id)
        ORDER BY b.status_updated_at DESC
        LIMIT 10
      ) r), '[]'::jsonb)
  )
$$;

CREATE OR REPLACE FUNCTION public.get_token_bills(p_date date DEFAULT NULL, p_since timestamptz DEFAULT NULL, p_branch_id uuid DEFAULT NULL, p_open_only boolean DEFAULT true)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(t.doc ORDER BY t.created_at ASC), '[]'::jsonb)
  FROM (
    SELECT b.created_at,
      jsonb_build_object('id', b.id, 'bill_no', b.bill_no, 'table_no', b.table_no, 'order_type', b.order_type,
                         'kitchen_status', b.kitchen_status, 'service_status', b.service_status,
                         'created_at', b.created_at) AS doc
    FROM public.bills b
    WHERE auth.uid() IS NOT NULL
      AND (p_date IS NOT NULL OR p_since IS NOT NULL)
      AND b.admin_id = public.get_my_admin_id()
      AND (p_date IS NULL OR b.date = p_date)
      AND (p_since IS NULL OR b.created_at >= p_since)
      AND b.kitchen_status IN ('pending', 'preparing', 'ready')
      AND (NOT p_open_only OR (COALESCE(b.is_deleted, false) = false
                               AND b.service_status NOT IN ('completed', 'rejected')))
      AND (p_branch_id IS NULL OR b.branch_id = p_branch_id)
      AND public.has_branch_read_access(b.admin_id, b.branch_id)
    ORDER BY b.created_at ASC
    LIMIT 200
  ) t
$$;

CREATE OR REPLACE FUNCTION public.set_bill_order_status(
  p_bill_id uuid,
  p_kitchen_status text DEFAULT NULL,
  p_service_status text DEFAULT NULL,
  p_eta_minutes integer DEFAULT NULL,
  p_touch_status_time boolean DEFAULT false)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_admin uuid;
  v_branch uuid;
  v_allowed constant text[] := ARRAY['pending', 'preparing', 'ready', 'served', 'completed', 'rejected'];
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF p_kitchen_status IS NULL AND p_service_status IS NULL AND p_eta_minutes IS NULL THEN
    RETURN false;
  END IF;
  IF (p_kitchen_status IS NOT NULL AND NOT (p_kitchen_status = ANY (v_allowed)))
     OR (p_service_status IS NOT NULL AND NOT (p_service_status = ANY (v_allowed))) THEN
    RAISE EXCEPTION 'Unknown order status' USING ERRCODE = '22023';
  END IF;
  IF p_eta_minutes IS NOT NULL AND (p_eta_minutes < 0 OR p_eta_minutes > 1440) THEN
    RAISE EXCEPTION 'Promised time is out of range' USING ERRCODE = '22023';
  END IF;

  SELECT b.admin_id, b.branch_id INTO v_admin, v_branch FROM public.bills b WHERE b.id = p_bill_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  IF v_admin IS DISTINCT FROM public.get_my_admin_id()
     OR NOT public.has_branch_write_access(v_admin, v_branch) THEN
    RAISE EXCEPTION 'Not allowed to update this order' USING ERRCODE = '42501';
  END IF;

  UPDATE public.bills b SET
    kitchen_status    = COALESCE(p_kitchen_status, b.kitchen_status),
    service_status    = COALESCE(p_service_status, b.service_status),
    status_updated_at = CASE WHEN p_touch_status_time THEN now() ELSE b.status_updated_at END,
    eta_minutes       = COALESCE(p_eta_minutes, b.eta_minutes),
    eta_updated_at    = CASE WHEN p_eta_minutes IS NOT NULL THEN now() ELSE b.eta_updated_at END
  WHERE b.id = p_bill_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_bill_number_seed(p_since timestamptz DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(t.bill_no), '[]'::jsonb)
  FROM (
    SELECT b.bill_no
    FROM public.bills b
    WHERE auth.uid() IS NOT NULL
      AND b.admin_id = public.get_my_admin_id()
      AND (p_since IS NULL OR b.created_at >= p_since)
      AND b.bill_no NOT LIKE 'BILL-OFF-%'
      AND b.bill_no NOT LIKE 'BILL-ONLINE-%'
      AND public.has_branch_read_access(b.admin_id, b.branch_id)
    ORDER BY b.created_at DESC
    LIMIT 200
  ) t
$$;

CREATE OR REPLACE FUNCTION public.get_item_sales_lines(
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_date date DEFAULT NULL,
  p_branch_id uuid DEFAULT NULL,
  p_include_deleted boolean DEFAULT false)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
      'bill_id', b.id, 'sold_at', b.created_at, 'bill_date', b.date,
      'item_id', bi.item_id, 'quantity', bi.quantity, 'unit', bi.unit,
      'item_name_override', bi.item_name_override, 'item_name', i.name)), '[]'::jsonb)
  FROM public.bills b
  JOIN public.bill_items bi ON bi.bill_id = b.id
  LEFT JOIN public.items i ON i.id = bi.item_id
  WHERE auth.uid() IS NOT NULL
    AND (p_from IS NOT NULL OR p_date IS NOT NULL)
    AND b.admin_id = public.get_my_admin_id()
    AND (p_from IS NULL OR b.created_at >= p_from)
    AND (p_to IS NULL OR b.created_at < p_to)
    AND (p_date IS NULL OR b.date = p_date)
    AND (p_include_deleted OR COALESCE(b.is_deleted, false) = false)
    AND (p_branch_id IS NULL OR b.branch_id = p_branch_id)
    AND public.has_branch_read_access(b.admin_id, b.branch_id)
    AND (
      EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = auth.uid() AND p.role::text = 'admin')
      OR EXISTS (SELECT 1 FROM public.user_permissions up
                 WHERE up.user_id = auth.uid() AND up.has_access
                   AND up.page_name IN ('items', 'stock', 'kitchen', 'dashboard', 'analytics',
                                        'reports', 'billing', 'tableBilling', 'calci_billing'))
    )
$$;

CREATE OR REPLACE FUNCTION public.get_table_last_bill_kot(p_table_no text)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', b.id, 'bill_no', b.bill_no,
    'bill_items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'quantity', bi.quantity,
        'name', COALESCE(bi.item_name_override, i.name),
        'items', CASE WHEN i.id IS NULL THEN NULL ELSE jsonb_build_object('name', i.name, 'unit', i.unit) END
      ) ORDER BY bi.created_at, bi.id)
      FROM public.bill_items bi
      LEFT JOIN public.items i ON i.id = bi.item_id
      WHERE bi.bill_id = b.id), '[]'::jsonb))
  FROM public.bills b
  WHERE auth.uid() IS NOT NULL
    AND p_table_no IS NOT NULL
    AND b.admin_id = public.get_my_admin_id()
    AND b.table_no = p_table_no
    AND public.has_branch_read_access(b.admin_id, b.branch_id)
  ORDER BY b.created_at DESC
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.get_kitchen_bills(date, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_service_bills(date, uuid, timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_token_bills(date, timestamptz, uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_bill_order_status(uuid, text, text, integer, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_bill_number_seed(timestamptz) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_item_sales_lines(timestamptz, timestamptz, date, uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_table_last_bill_kot(text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_kitchen_bills(date, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_service_bills(date, uuid, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_token_bills(date, timestamptz, uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_bill_order_status(uuid, text, text, integer, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_bill_number_seed(timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_item_sales_lines(timestamptz, timestamptz, date, uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_table_last_bill_kot(text) TO authenticated, service_role;