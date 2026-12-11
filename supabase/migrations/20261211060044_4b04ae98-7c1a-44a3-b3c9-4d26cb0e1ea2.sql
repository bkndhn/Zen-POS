CREATE OR REPLACE FUNCTION private.get_bill_number_seed(p_since timestamptz DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(t.bill_no),'[]'::jsonb) FROM (
 SELECT b.bill_no FROM public.bills b WHERE auth.uid() IS NOT NULL AND b.admin_id=public.get_my_admin_id()
 AND (p_since IS NULL OR b.created_at>=p_since)
 AND b.bill_no NOT LIKE 'BILL-OFF-%' AND b.bill_no NOT LIKE 'BILL-ONLINE-%'
 AND public.has_branch_read_access(b.admin_id,NULL)
 ORDER BY b.created_at DESC LIMIT 200
 ) t
$$;