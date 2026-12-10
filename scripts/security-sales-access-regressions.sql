-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together, including stock, notifications and permission rows.
DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; owner public.profiles%ROWTYPE; outsider public.profiles%ROWTYPE;
 branch uuid; item uuid:=gen_random_uuid(); peer_bill uuid:=gen_random_uuid(); own_bill uuid:=gen_random_uuid();
 shift_id uuid:=gen_random_uuid(); result jsonb; n integer; passed integer:=0;
BEGIN
 BEGIN
  SELECT p.* INTO staff FROM public.profiles p JOIN public.profiles o ON o.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND o.status='active'
   AND EXISTS(SELECT 1 FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=p.user_id AND b.admin_id=p.admin_id)
   AND NOT EXISTS(SELECT 1 FROM public.user_permissions u WHERE u.user_id=p.user_id AND u.page_name='reports' AND u.has_access) LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Active non-report cashier fixture unavailable'; END IF;
  SELECT * INTO owner FROM public.profiles WHERE id=staff.admin_id;
  SELECT ub.branch_id INTO branch FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=staff.user_id AND b.admin_id=staff.admin_id LIMIT 1;
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.items(id,name,price,admin_id,branch_id,unlimited_stock,base_value,stock_quantity)
   VALUES(item,'Order-only regression fixture',120,staff.admin_id,branch,true,1,30);
  INSERT INTO public.bills(id,bill_no,admin_id,branch_id,created_by,total_amount,payment_mode,kitchen_status,service_status,date,customer_phone)
   VALUES(peer_bill,'SALES-CHECK-PEER-'||peer_bill,staff.admin_id,branch,owner.user_id,240,'cash','pending','pending',current_date,'9876543210'),
         (own_bill,'SALES-CHECK-OWN-'||own_bill,staff.admin_id,branch,staff.user_id,120,'cash','pending','pending',current_date,NULL);
  INSERT INTO public.bill_items(bill_id,item_id,price,quantity,total) VALUES(peer_bill,item,120,2,240),(own_bill,item,120,1,120);
  INSERT INTO public.shifts(id,admin_id,branch_id,user_id,opened_at,opening_cash,status) VALUES(shift_id,staff.admin_id,branch,staff.user_id,now()-interval '1 minute',100,'open');
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.bills WHERE id=peer_bill;
  IF n<>0 THEN RAISE EXCEPTION 'Non-report staff read a peer sale'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.bill_items WHERE bill_id=peer_bill;
  IF n<>0 THEN RAISE EXCEPTION 'Non-report staff read peer prices'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.bills WHERE id=own_bill;
  IF n<>1 THEN RAISE EXCEPTION 'Cashier own receipt/replay read blocked'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.bill_items WHERE bill_id=own_bill;
  IF n<>1 THEN RAISE EXCEPTION 'Cashier own receipt lines blocked'; END IF; passed:=passed+1;
  IF public.can_read_report_bills(staff.admin_id,branch) THEN RAISE EXCEPTION 'No-PIN tenant bypassed Reports permission'; END IF; passed:=passed+1;
  result:=public.get_kitchen_bills(current_date,branch);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x->>'id'=peer_bill::text AND jsonb_array_length(x->'bill_items')=1) THEN RAISE EXCEPTION 'Kitchen lost peer ticket'; END IF;
  IF result::text ~ '"(total_amount|total|price|purchase_rate|customer_phone|customer_mobile|payment_mode|discount|total_tax)"' THEN RAISE EXCEPTION 'Kitchen leaked financial fields'; END IF; passed:=passed+1;
  result:=public.get_service_bills(current_date,branch,NULL);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result->'active') x WHERE x->>'id'=peer_bill::text) THEN RAISE EXCEPTION 'Service lost peer ticket'; END IF;
  IF result::text ~ '"(total_amount|total|price|purchase_rate|customer_phone|customer_mobile|payment_mode|discount|total_tax)"' THEN RAISE EXCEPTION 'Service leaked financial fields'; END IF; passed:=passed+1;
  result:=public.get_token_bills(current_date,NULL,branch,true);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x->>'id'=peer_bill::text) THEN RAISE EXCEPTION 'Tokens lost peer ticket'; END IF;
  IF result::text ~ '"(total_amount|customer_phone|payment_mode)"' THEN RAISE EXCEPTION 'Tokens leaked transaction data'; END IF; passed:=passed+1;
  result:=public.get_bill_number_seed(NULL);
  IF NOT result ? ('SALES-CHECK-PEER-'||peer_bill) THEN RAISE EXCEPTION 'Counter seed cannot see peer number'; END IF; passed:=passed+1;
  result:=public.get_item_sales_lines(now()-interval '1 minute',NULL,NULL,branch,false);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x->>'bill_id'=peer_bill::text AND (x->>'quantity')::numeric=2) THEN RAISE EXCEPTION 'Stock/prep lost sold quantity'; END IF;
  IF result::text ~ '"(total|price|customer_phone|total_amount)"' THEN RAISE EXCEPTION 'Stock reader leaked prices'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.bill_order_events WHERE bill_id=peer_bill;
  IF n<>1 THEN RAISE EXCEPTION 'Non-report live order event unavailable'; END IF; passed:=passed+1;
  IF NOT public.set_bill_order_status(peer_bill,'ready','ready',12,true) THEN RAISE EXCEPTION 'Peer kitchen status update failed'; END IF;
  result:=public.get_token_bills(current_date,NULL,branch,true);
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x->>'id'=peer_bill::text AND x->>'kitchen_status'='ready') THEN RAISE EXCEPTION 'Ready status not read back'; END IF; passed:=passed+1;
  IF NOT public.set_bill_order_status(peer_bill,NULL,'completed',NULL,true) THEN RAISE EXCEPTION 'Service completion failed'; END IF;
  result:=public.get_service_bills(current_date,branch,now()-interval '5 minutes');
  IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(result->'recent') x WHERE x->>'id'=peer_bill::text) THEN RAISE EXCEPTION 'Service undo list lost completed ticket'; END IF; passed:=passed+1;
  BEGIN
   PERFORM public.set_bill_order_status(peer_bill,'invalid-status',NULL,NULL,false);
   RAISE EXCEPTION 'Invalid order status accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL; END; passed:=passed+1;
  result:=public.get_shift_sales_tally(branch,shift_id,NULL);
  IF (result->>'total_bills')::integer<2 THEN RAISE EXCEPTION 'Own open shift tally lost peer sales'; END IF;
  IF result::text ~ '"(bill_no|customer_phone|created_by|bill_items)"' THEN RAISE EXCEPTION 'Shift tally leaked transaction rows'; END IF; passed:=passed+1;
  result:=public.get_popular_order_items(100);
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(result) x WHERE x->'total_revenue'<>'null'::jsonb) THEN RAISE EXCEPTION 'Popular items leaked revenue to cashier'; END IF; passed:=passed+1;
  RESET ROLE;
  IF NOT EXISTS(SELECT 1 FROM public.bills WHERE id=peer_bill AND total_amount=240 AND kitchen_status='ready' AND service_status='completed' AND eta_minutes=12) THEN RAISE EXCEPTION 'Operational status changed amount or failed'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.items WHERE id=item AND stock_quantity=30) THEN RAISE EXCEPTION 'Operational update deducted stock'; END IF; passed:=passed+1;
  INSERT INTO public.user_permissions(user_id,page_name,has_access) VALUES(staff.user_id,'reports',true) ON CONFLICT(user_id,page_name) DO UPDATE SET has_access=true;
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.bills WHERE id=peer_bill;
  IF n<>1 THEN RAISE EXCEPTION 'Reports-authorized staff cannot read peer bill'; END IF; passed:=passed+1;
  RESET ROLE;
  INSERT INTO private.report_pins(admin_id,scope_key,pin_hash) VALUES(staff.admin_id,'all',extensions.crypt('1234',extensions.gen_salt('bf'))) ON CONFLICT(admin_id,scope_key) DO UPDATE SET pin_hash=EXCLUDED.pin_hash;
  DELETE FROM private.report_pin_unlocks WHERE user_id=staff.user_id;
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.bills WHERE id=peer_bill;
  IF n<>0 THEN RAISE EXCEPTION 'Locked Reports PIN exposed peer sale'; END IF; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.bills WHERE id=peer_bill;
  IF n<>1 THEN RAISE EXCEPTION 'Owner lost sales access'; END IF; passed:=passed+1;
  RESET ROLE;
  SELECT * INTO outsider FROM public.profiles WHERE role='admin' AND id<>staff.admin_id AND status='active' LIMIT 1;
  IF outsider.id IS NULL THEN RAISE EXCEPTION 'Other-tenant fixture unavailable'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  result:=public.get_kitchen_bills(current_date,branch);
  IF result<>'[]'::jsonb THEN RAISE EXCEPTION 'Other tenant read kitchen tickets'; END IF; passed:=passed+1;
  BEGIN
   PERFORM public.set_bill_order_status(peer_bill,'pending',NULL,NULL,false);
   RAISE EXCEPTION 'Other tenant changed order';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  result:=public.get_bill_number_seed(NULL);
  IF result<>'[]'::jsonb THEN RAISE EXCEPTION 'Profile-less user read bill numbers'; END IF; passed:=passed+1;
  RESET ROLE;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE '% sales-access regression checks passed; all fixtures rolled back',passed;
 END;
END $tests$;