CREATE OR REPLACE FUNCTION public.can_read_report_bills(p_admin_id uuid,p_branch_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,private AS $$
 SELECT coalesce(
 p_admin_id=public.get_user_admin_id()
 AND public.has_branch_read_access(p_admin_id,p_branch_id)
 AND (
 EXISTS(SELECT 1 FROM public.profiles p WHERE p.user_id=auth.uid() AND p.id=p_admin_id AND p.role='admin')
 OR (
 public.has_page_permission(auth.uid(),'reports')
 AND (
 NOT EXISTS(SELECT 1 FROM private.report_pins rp WHERE rp.admin_id=p_admin_id)
 OR EXISTS(SELECT 1 FROM private.report_pin_unlocks u WHERE u.user_id=auth.uid() AND u.expires_at>now() AND u.scope_key IN ('all',coalesce(p_branch_id::text,'all')))
 )
 )
 ),false)
$$;
DROP POLICY bills_select ON public.bills;
CREATE POLICY bills_select ON public.bills FOR SELECT TO authenticated USING (
 admin_id=public.get_user_admin_id()
 AND public.has_branch_read_access(admin_id,branch_id)
 AND (
 public.can_read_report_bills(admin_id,branch_id)
 OR (created_by=auth.uid() AND (
 public.has_page_permission(auth.uid(),'billing')
 OR public.has_page_permission(auth.uid(),'tableBilling')
 OR public.has_page_permission(auth.uid(),'calci_billing')
 ))
 )
);
-- A restrictive parent visibility guard also applies to permissive bill-item policies.
CREATE POLICY bill_items_sales_visibility ON public.bill_items AS RESTRICTIVE FOR SELECT TO authenticated
 USING(EXISTS(SELECT 1 FROM public.bills b WHERE b.id=bill_items.bill_id));

CREATE OR REPLACE FUNCTION private.get_popular_order_items(p_limit integer DEFAULT 10)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(t.doc ORDER BY t.qty DESC),'[]'::jsonb) FROM (
 SELECT sum(bi.quantity) qty,jsonb_build_object('id',i.id,'name',i.name,'category',i.category,'price',i.price,'image_url',i.image_url,'total_quantity',sum(bi.quantity),
 'total_revenue',CASE WHEN bool_and(public.can_read_report_bills(b.admin_id,b.branch_id)) THEN sum(bi.total) ELSE NULL END) doc
 FROM public.bill_items bi JOIN public.bills b ON b.id=bi.bill_id JOIN public.items i ON i.id=bi.item_id
 WHERE auth.uid() IS NOT NULL AND b.admin_id=public.get_user_admin_id() AND public.has_branch_read_access(b.admin_id,b.branch_id)
 AND (public.has_page_permission(auth.uid(),'billing') OR public.has_page_permission(auth.uid(),'tableBilling') OR public.has_page_permission(auth.uid(),'reports'))
 GROUP BY i.id,i.name,i.category,i.price,i.image_url ORDER BY qty DESC LIMIT greatest(1,least(coalesce(p_limit,10),100))
 ) t
$$;
CREATE OR REPLACE FUNCTION public.get_popular_order_items(p_limit integer DEFAULT 10) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT private.get_popular_order_items(p_limit) $$;
REVOKE ALL ON FUNCTION private.get_popular_order_items(integer),public.get_popular_order_items(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.get_popular_order_items(integer),public.get_popular_order_items(integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION private.get_customer_favourite_items(p_phone text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(t.name ORDER BY t.qty DESC),'[]'::jsonb) FROM (
 SELECT i.name,sum(bi.quantity) qty FROM public.bill_items bi JOIN public.items i ON i.id=bi.item_id JOIN (
 SELECT b.id FROM public.bills b WHERE auth.uid() IS NOT NULL AND p_phone ~ '^[0-9]{10}$'
 AND b.admin_id=public.get_user_admin_id() AND public.has_branch_read_access(b.admin_id,b.branch_id)
 AND right(regexp_replace(coalesce(b.customer_phone,''),'[^0-9]','','g'),10)=p_phone
 AND (public.has_page_permission(auth.uid(),'billing') OR public.has_page_permission(auth.uid(),'customers'))
 ORDER BY b.created_at DESC LIMIT 20
 ) b ON b.id=bi.bill_id GROUP BY i.name ORDER BY qty DESC LIMIT 2
 ) t
$$;
CREATE OR REPLACE FUNCTION public.get_customer_favourite_items(p_phone text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT private.get_customer_favourite_items(p_phone) $$;
REVOKE ALL ON FUNCTION private.get_customer_favourite_items(text),public.get_customer_favourite_items(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.get_customer_favourite_items(text),public.get_customer_favourite_items(text) TO authenticated,service_role;
