CREATE TABLE public.bill_order_events (
 bill_id uuid PRIMARY KEY REFERENCES public.bills(id) ON DELETE CASCADE,
 admin_id uuid NOT NULL, branch_id uuid, bill_no text,
 kitchen_status text, service_status text, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.bill_order_events TO authenticated;
GRANT ALL ON public.bill_order_events TO service_role;
ALTER TABLE public.bill_order_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY bill_order_events_read ON public.bill_order_events FOR SELECT TO authenticated
 USING (admin_id=public.get_user_admin_id() AND public.has_branch_read_access(admin_id,branch_id));
CREATE INDEX bill_order_events_admin_branch ON public.bill_order_events(admin_id,branch_id);
CREATE OR REPLACE FUNCTION private.publish_bill_order_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.admin_id IS NOT NULL THEN
 INSERT INTO public.bill_order_events(bill_id,admin_id,branch_id,bill_no,kitchen_status,service_status,updated_at)
 VALUES(NEW.id,NEW.admin_id,NEW.branch_id,NEW.bill_no,NEW.kitchen_status,NEW.service_status,clock_timestamp())
 ON CONFLICT(bill_id) DO UPDATE SET admin_id=EXCLUDED.admin_id,branch_id=EXCLUDED.branch_id,bill_no=EXCLUDED.bill_no,kitchen_status=EXCLUDED.kitchen_status,service_status=EXCLUDED.service_status,updated_at=EXCLUDED.updated_at;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.publish_bill_order_event() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER publish_bill_order_event AFTER INSERT OR UPDATE ON public.bills FOR EACH ROW EXECUTE FUNCTION private.publish_bill_order_event();
ALTER PUBLICATION supabase_realtime ADD TABLE public.bill_order_events;

CREATE OR REPLACE FUNCTION private.get_shift_sales_tally(p_branch_id uuid,p_shift_id uuid DEFAULT NULL,p_date date DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,private AS $$
DECLARE v_admin uuid:=public.get_user_admin_id(); v_shift public.shifts%ROWTYPE; v_owner boolean; v_report boolean; v_from timestamptz; v_to timestamptz; v_pay jsonb; v_total numeric; v_count bigint;
BEGIN
 IF auth.uid() IS NULL OR v_admin IS NULL OR NOT public.has_branch_read_access(v_admin,p_branch_id) THEN RAISE EXCEPTION 'Not allowed to view this shift' USING ERRCODE='42501'; END IF;
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND role='admin' AND id=v_admin) INTO v_owner;
 v_report:=public.has_page_permission(auth.uid(),'reports') AND public.can_read_report_bills(v_admin,p_branch_id);
 IF p_shift_id IS NOT NULL THEN
 SELECT * INTO v_shift FROM public.shifts WHERE id=p_shift_id AND admin_id=v_admin AND branch_id=p_branch_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Shift not found' USING ERRCODE='42501'; END IF;
 IF NOT (v_owner OR v_report OR (v_shift.status='open' AND v_shift.user_id=auth.uid() AND public.has_page_permission(auth.uid(),'billing'))) THEN RAISE EXCEPTION 'Only your own open shift can be tallied' USING ERRCODE='42501'; END IF;
 v_from:=v_shift.opened_at; v_to:=v_shift.closed_at;
 ELSIF NOT (v_owner OR v_report) OR p_date IS NULL THEN
 RAISE EXCEPTION 'Open your shift before closing the drawer' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(sum(b.total_amount),0),count(*) INTO v_total,v_count FROM public.bills b WHERE b.admin_id=v_admin AND b.branch_id=p_branch_id AND NOT coalesce(b.is_deleted,false) AND ((p_shift_id IS NOT NULL AND b.created_at>=v_from AND (v_to IS NULL OR b.created_at<=v_to)) OR (p_shift_id IS NULL AND b.date=p_date));
 SELECT coalesce(jsonb_object_agg(t.mode,t.amount),'{}') INTO v_pay FROM (
 SELECT mode,sum(amount) amount FROM (
 SELECT lower(e.key) mode,CASE WHEN jsonb_typeof(e.value)='number' THEN (e.value::text)::numeric ELSE 0 END amount
 FROM public.bills b CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(b.payment_details)='object' THEN b.payment_details ELSE '{}' END) e
 WHERE b.admin_id=v_admin AND b.branch_id=p_branch_id AND NOT coalesce(b.is_deleted,false) AND ((p_shift_id IS NOT NULL AND b.created_at>=v_from AND (v_to IS NULL OR b.created_at<=v_to)) OR (p_shift_id IS NULL AND b.date=p_date))
 UNION ALL
 SELECT lower(b.payment_mode::text),b.total_amount FROM public.bills b WHERE b.admin_id=v_admin AND b.branch_id=p_branch_id AND NOT coalesce(b.is_deleted,false) AND (b.payment_details IS NULL OR b.payment_details='{}' OR jsonb_typeof(b.payment_details)<>'object') AND ((p_shift_id IS NOT NULL AND b.created_at>=v_from AND (v_to IS NULL OR b.created_at<=v_to)) OR (p_shift_id IS NULL AND b.date=p_date))
 ) x GROUP BY mode) t;
 RETURN jsonb_build_object('total_amount',v_total,'total_bills',v_count,'payment_totals',v_pay);
END $$;
REVOKE ALL ON FUNCTION private.get_shift_sales_tally(uuid,uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.get_shift_sales_tally(uuid,uuid,date) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.get_shift_sales_tally(p_branch_id uuid,p_shift_id uuid DEFAULT NULL,p_date date DEFAULT NULL) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT private.get_shift_sales_tally(p_branch_id,p_shift_id,p_date) $$;
REVOKE ALL ON FUNCTION public.get_shift_sales_tally(uuid,uuid,date) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_shift_sales_tally(uuid,uuid,date) TO authenticated,service_role;