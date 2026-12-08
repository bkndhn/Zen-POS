REVOKE ALL ON FUNCTION public.guard_staff_direct_bill_write() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_staff_direct_bill_item_write() FROM PUBLIC, anon, authenticated;

-- Keep shared recent-bill visibility unchanged pending a contextual decision.
DROP POLICY IF EXISTS bills_select ON public.bills;
CREATE POLICY bills_select ON public.bills FOR SELECT TO authenticated
USING (has_branch_read_access(admin_id, branch_id) AND ((created_by = auth.uid()) OR (created_at >= (now() - interval '2 days')) OR can_read_report_bills(admin_id, branch_id)));
DROP FUNCTION public.can_read_recent_bills();

-- Supabase identity linking retains the same auth user id. Never reassign a profile
-- to a newly created auth user merely because a public mapping matches.
DO $$
DECLARE d text; old_fragment text := 'SELECT profile_id INTO v_existing_profile_id FROM auth_providers
  WHERE provider = v_provider AND provider_uid = v_provider_uid;';
BEGIN
  SELECT pg_get_functiondef('public.handle_new_user()'::regprocedure) INTO d;
  IF position(old_fragment in d) = 0 THEN RAISE EXCEPTION 'Signup guard context mismatch'; END IF;
  d := replace(d, old_fragment, 'SELECT id INTO v_existing_profile_id FROM public.profiles WHERE user_id = NEW.id;');
  EXECUTE d;
END $$;

-- Legacy creation overloads are unused by the app; authenticated checkout uses
-- the checked secure_create_bill(jsonb,jsonb) entry point.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname='create_bill_transaction'
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.signature);
  END LOOP;
END $$;

-- Close the not-found item fallback only for staff, preserving owner custom lines.
DO $$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef('public.secure_create_bill(jsonb,jsonb)'::regprocedure) INTO d;
  IF position('    IF v_is_staff AND v_found THEN' in d)=0 THEN RAISE EXCEPTION 'Checkout guard context mismatch'; END IF;
  d := replace(d, '    IF v_is_staff AND v_found THEN',
    '    IF v_is_staff AND v_item_id IS NOT NULL AND NOT v_found THEN
      RAISE EXCEPTION ''Item not found in this branch'';
    END IF;
    IF v_is_staff AND v_found THEN');
  EXECUTE d;
END $$;

CREATE OR REPLACE FUNCTION public.secure_update_bill(p_bill_id uuid, p_bill jsonb, p_items jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
 b public.bills%ROWTYPE; me public.profiles%ROWTYPE; catalog public.items%ROWTYPE;
 prior public.bill_items%ROWTYPE; line jsonb; lines jsonb := '[]'; item_id uuid;
 qty numeric; price numeric; base numeric; amount numeric; rate numeric; cess_rate numeric;
 taxable numeric; cgst numeric; sgst numeric; cess numeric; tax numeric; inclusive boolean;
 subtotal numeric := 0; exclusive_tax numeric := 0; tax_total numeric := 0; add_total numeric := 0;
 discount_value numeric; grand_total numeric; hh numeric := 0; menu_price numeric; is_staff boolean;
 entries jsonb := '[]'; summary jsonb; total_taxable numeric := 0; total_cgst numeric := 0;
 total_sgst numeric := 0; total_cess numeric := 0; gst_enabled boolean := false;
 local_now timestamp := now() AT TIME ZONE 'Asia/Kolkata'; charge jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
 SELECT * INTO me FROM profiles WHERE user_id=auth.uid();
 IF NOT FOUND OR me.status::text IS DISTINCT FROM 'active' THEN RAISE EXCEPTION 'Account is not active'; END IF;
 SELECT * INTO b FROM bills WHERE id=p_bill_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bill not found'; END IF;
 IF NOT coalesce(has_branch_write_access(b.admin_id,b.branch_id),false) THEN RAISE EXCEPTION 'Not authorized'; END IF;
 is_staff := me.role::text = 'user';
 IF p_items IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)=0 THEN RAISE EXCEPTION 'Cart is empty'; END IF;
 discount_value := coalesce((p_bill->>'discount')::numeric,0);
 IF discount_value < 0 OR discount_value::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid discount'; END IF;
 SELECT coalesce(s.gst_enabled,false) INTO gst_enabled FROM shop_settings s
 WHERE s.user_id=(SELECT user_id FROM profiles WHERE id=b.admin_id) AND (s.branch_id=b.branch_id OR s.branch_id IS NULL)
 ORDER BY (s.branch_id=b.branch_id) DESC NULLS LAST LIMIT 1;
 SELECT least(greatest(coalesce(max(h.discount_percent),0),0),100) INTO hh FROM happy_hours h
 WHERE h.admin_id=b.admin_id AND coalesce(h.is_active,true) AND coalesce(h.applies_to,'all')='all'
 AND (h.branch_id IS NULL OR h.branch_id=b.branch_id)
 AND (h.days_of_week IS NULL OR cardinality(h.days_of_week)=0 OR extract(dow FROM local_now)::int=ANY(h.days_of_week))
 AND ((h.start_time<=h.end_time AND local_now::time>=h.start_time AND local_now::time<h.end_time)
 OR (h.start_time>h.end_time AND (local_now::time>=h.start_time OR local_now::time<h.end_time)));
 FOR line IN SELECT * FROM jsonb_array_elements(p_items) LOOP
  item_id := nullif(line->>'item_id','')::uuid;
  qty := (line->>'quantity')::numeric; price := (line->>'price')::numeric;
  IF qty IS NULL OR qty<=0 OR price IS NULL OR price<0 OR qty::text IN ('NaN','Infinity','-Infinity') OR price::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid bill line'; END IF;
  rate := 0; cess_rate := 0; inclusive := true; base := coalesce((line->>'base_value')::numeric,1);
  IF item_id IS NOT NULL THEN
   SELECT * INTO catalog FROM items WHERE id=item_id AND admin_id=b.admin_id AND branch_id=b.branch_id;
   IF NOT FOUND THEN RAISE EXCEPTION 'Item not found in this branch'; END IF;
   base := coalesce(nullif(catalog.base_value,0),1);
   menu_price := CASE lower(coalesce(b.channel,'store')) WHEN 'zomato' THEN coalesce(catalog.price_zomato,catalog.price)
    WHEN 'swiggy' THEN coalesce(catalog.price_swiggy,catalog.price) ELSE catalog.price END;
   menu_price := round(menu_price*(1-hh/100),2);
   SELECT * INTO prior FROM bill_items bi WHERE bi.bill_id=p_bill_id AND bi.item_id=item_id AND abs(bi.price-price)<0.005
    ORDER BY bi.created_at LIMIT 1;
   IF is_staff AND NOT FOUND AND abs(price-menu_price)>0.005 THEN RAISE EXCEPTION 'Staff must use the approved item price'; END IF;
   IF is_staff AND prior.id IS NOT NULL THEN base := coalesce(nullif(prior.base_value,0),base); END IF;
   IF coalesce(gst_enabled,false) AND catalog.tax_rate_id IS NOT NULL THEN
    SELECT tr.rate,coalesce(tr.cess_rate,0) INTO rate,cess_rate FROM tax_rates tr WHERE tr.id=catalog.tax_rate_id AND tr.admin_id=b.admin_id;
    rate := coalesce(rate,0); cess_rate := coalesce(cess_rate,0); inclusive := coalesce(catalog.is_tax_inclusive,true);
   END IF;
  ELSE
   IF is_staff AND NOT coalesce(has_page_permission(auth.uid(),'calci_billing'),false) THEN RAISE EXCEPTION 'Calculator billing access required'; END IF;
  END IF;
  IF base<=0 OR base::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid pricing base'; END IF;
  amount := (qty/base)*price;
  taxable := CASE WHEN inclusive THEN round(amount*100/(100+rate+cess_rate),2) ELSE amount END;
  cgst := round(round(taxable*rate/100,2)/2,2); sgst := cgst; cess := round(taxable*cess_rate/100,2);
  tax := round(cgst+sgst+cess,2);
  subtotal := subtotal+amount; tax_total := tax_total+tax;
  total_taxable := total_taxable+taxable; total_cgst := total_cgst+cgst; total_sgst := total_sgst+sgst; total_cess := total_cess+cess;
  IF NOT inclusive THEN exclusive_tax := exclusive_tax+tax; END IF;
  IF rate>0 OR cess_rate>0 THEN entries := entries || jsonb_build_array(jsonb_build_object('taxName','GST '||rate||'%', 'taxRate',rate,'taxableAmount',taxable,'cgst',cgst,'sgst',sgst,'cess',cess,'totalTax',tax)); END IF;
  lines := lines || jsonb_build_array(line || jsonb_build_object('price',price,'quantity',qty,'total',amount,'base_value',base,
    'tax_rate',rate,'tax_rate_snapshot',rate,'taxable_amount',taxable,'tax_amount',tax,
    'tax_type',CASE WHEN inclusive THEN 'inclusive' ELSE 'exclusive' END));
 END LOOP;
 IF jsonb_typeof(b.additional_charges)='array' THEN
  FOR charge IN SELECT * FROM jsonb_array_elements(b.additional_charges) LOOP
   IF coalesce((charge->>'amount')::numeric,0)<0 THEN RAISE EXCEPTION 'Invalid additional charge'; END IF;
   add_total := add_total+coalesce((charge->>'amount')::numeric,0);
  END LOOP;
 END IF;
 IF is_staff AND discount_value > round((subtotal+exclusive_tax+add_total)*0.20,2)+0.01 THEN RAISE EXCEPTION 'Discount exceeds the 20 percent staff limit'; END IF;
 grand_total := round(greatest(0,subtotal-discount_value)+exclusive_tax+add_total,2);
 summary := jsonb_build_object('entries',entries,'totalTaxable',round(total_taxable,2),'totalCgst',round(total_cgst,2),'totalSgst',round(total_sgst,2),'totalCess',round(total_cess,2),'totalTax',round(tax_total,2));
 DELETE FROM bill_items WHERE bill_id=p_bill_id;
 INSERT INTO bill_items (bill_id,item_id,quantity,price,total,billing_type,item_name_override,base_value,unit,variant_id,tax_rate_snapshot,tax_rate,tax_type,taxable_amount,tax_amount,hsn_code)
 SELECT p_bill_id,nullif(e->>'item_id','')::uuid,(e->>'quantity')::numeric,(e->>'price')::numeric,(e->>'total')::numeric,
  coalesce(e->>'billing_type','pos'),e->>'item_name_override',(e->>'base_value')::numeric,e->>'unit',nullif(e->>'variant_id','')::uuid,
  (e->>'tax_rate_snapshot')::numeric,(e->>'tax_rate')::numeric,e->>'tax_type',(e->>'taxable_amount')::numeric,(e->>'tax_amount')::numeric,e->>'hsn_code'
 FROM jsonb_array_elements(lines) e;
 UPDATE bills SET total_amount=grand_total,discount=discount_value,
 payment_mode=coalesce((p_bill->>'payment_mode')::payment_method,payment_mode),is_edited=true,total_tax=round(tax_total,2),tax_summary=summary,round_off=0
 WHERE id=p_bill_id;
 RETURN jsonb_build_object('success',true,'bill_id',p_bill_id,'total_amount',grand_total);
END $$;
REVOKE ALL ON FUNCTION public.secure_update_bill(uuid,jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.secure_update_bill(uuid,jsonb,jsonb) TO authenticated,service_role;