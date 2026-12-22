-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together. A run without an error means every check passed.
DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; owner public.profiles%ROWTYPE;
 branch uuid; pur uuid:=gen_random_uuid(); n integer; ok boolean; msg text; j jsonb; passed integer:=0;
 bill jsonb; it public.items%ROWTYPE; bv numeric;
BEGIN
 BEGIN
  SELECT p.* INTO staff FROM public.profiles p JOIN public.profiles o ON o.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND o.status='active'
   AND EXISTS(SELECT 1 FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=p.user_id AND b.admin_id=p.admin_id) LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Active staff fixture unavailable'; END IF;
  SELECT * INTO owner FROM public.profiles WHERE id=staff.admin_id;
  SELECT ub.branch_id INTO branch FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=staff.user_id AND b.admin_id=staff.admin_id LIMIT 1;
  bill := jsonb_build_object('bill_no','ZZ-SEC-1','created_by',staff.user_id,'branch_id',branch,'admin_id',staff.admin_id,'payment_mode','cash');

  -- Fixtures: kitchen-only staff, no PIN, one saved purchase
  PERFORM set_config('request.jwt.claims','{}',true);
  DELETE FROM public.user_permissions WHERE user_id=staff.user_id;
  INSERT INTO public.user_permissions(user_id,page_name,has_access) VALUES(staff.user_id,'kitchen',true);
  DELETE FROM private.report_pins WHERE admin_id=owner.id;
  DELETE FROM private.report_pin_unlocks WHERE user_id IN (staff.user_id,owner.user_id);
  INSERT INTO public.purchases(id,admin_id,purchase_no,purchase_date,total_amount,created_by) VALUES(pur,owner.id,'ZZ-PUR',current_date,0,owner.user_id);

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  ok:=false; BEGIN PERFORM public.create_purchase_transaction(NULL,'ZZ',current_date,'ZZ','[]'::jsonb); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Not authorised to record purchases%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Staff without Purchases access recorded a purchase'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.void_purchase_transaction(pur,'zz'); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Not authorised to void purchases%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Staff without Purchases access voided a purchase'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.secure_create_bill(bill,'[]'::jsonb); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Not authorised to create bills%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Staff without billing access saved a bill'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Billing staff are not stopped by the new check; Purchases staff can record when no PIN is set
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.user_permissions(user_id,page_name,has_access) VALUES(staff.user_id,'tableBilling',true),(staff.user_id,'purchases',true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  msg:=''; BEGIN PERFORM public.secure_create_bill(bill,'[]'::jsonb); EXCEPTION WHEN OTHERS THEN msg:=SQLERRM; END;
  IF msg LIKE 'Not authorised to create bills%' THEN RAISE EXCEPTION 'Table Billing staff were refused a bill'; END IF; passed:=passed+1;
  j:=public.create_purchase_transaction(NULL,'ZZ',current_date,'ZZ','[]'::jsonb);
  IF j->>'id' IS NULL THEN RAISE EXCEPTION 'Purchases staff could not record a purchase'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Shop-wide PIN set: returns, voids and owner reads all wait for the PIN
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO private.report_pins(admin_id,scope_key,pin_hash,updated_at) VALUES(owner.id,'all',extensions.crypt('4321',extensions.gen_salt('bf')),now());
  DELETE FROM private.report_pin_unlocks WHERE user_id IN (staff.user_id,owner.user_id);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  ok:=false; BEGIN PERFORM public.create_purchase_return(NULL,NULL,current_date,'zz','zz','[]'::jsonb); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Purchase PIN required%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Return recorded without the PIN'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.void_purchase_transaction(pur,'zz'); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Purchase PIN required%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Purchase voided without the PIN'; END IF; passed:=passed+1;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.purchases WHERE id=pur;
  IF n<>0 THEN RAISE EXCEPTION 'Owner read purchases without the PIN'; END IF; passed:=passed+1;
  IF NOT public.verify_report_pin(NULL,'4321') THEN RAISE EXCEPTION 'Correct PIN refused'; END IF;
  SELECT count(*) INTO n FROM public.purchases WHERE id=pur;
  IF n<>1 THEN RAISE EXCEPTION 'Owner could not read purchases after the PIN'; END IF; passed:=passed+1;
  PERFORM public.void_purchase_transaction(pur,'zz');
  SELECT count(*) INTO n FROM public.purchases WHERE id=pur AND status='void';
  IF n<>1 THEN RAISE EXCEPTION 'Owner could not void after the PIN'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Online menu: a customer is saved only for a number that just ordered from this shop
  PERFORM set_config('request.jwt.claims','{}',true);
  DELETE FROM public.customers WHERE admin_id=owner.id AND phone IN ('9000000001','9000000002');
  PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
  SET LOCAL ROLE anon;
  PERFORM public.public_upsert_customer(owner.id,branch,'9000000001','ZZ Stranger');
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  SELECT count(*) INTO n FROM public.customers WHERE admin_id=owner.id AND phone='9000000001';
  IF n<>0 THEN RAISE EXCEPTION 'Customer added without an order'; END IF; passed:=passed+1;
  SELECT * INTO it FROM public.items WHERE admin_id=owner.id AND branch_id=branch AND coalesce(is_active,true) AND price>0 LIMIT 1;
  IF it.id IS NULL THEN RAISE EXCEPTION 'Menu item fixture unavailable'; END IF;
  bv:=coalesce(nullif(it.base_value,0),1);
  PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
  INSERT INTO public.remote_orders(admin_id,branch_id,device_id,customer_name,customer_phone,order_number,order_type,items,subtotal,total_amount,status,is_paid,payment_mode,payment_reference)
   VALUES(owner.id,branch,'zz-device','ZZ Order','90000 00002','ZZ1','pickup',jsonb_build_array(jsonb_build_object('id',it.id,'item_id',it.id,'name','x','price',1,'quantity',bv,'base_value',bv)),1,1,'pending',false,'upi','ZZUTR1234567');
  PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
  SET LOCAL ROLE anon;
  PERFORM public.public_upsert_customer(owner.id,gen_random_uuid(),'9000000002','ZZ Typed');
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  SELECT count(*) INTO n FROM public.customers WHERE admin_id=owner.id AND phone='9000000002' AND name='ZZ Order' AND branch_id=branch;
  IF n<>1 THEN RAISE EXCEPTION 'Ordering customer was not saved from the order'; END IF; passed:=passed+1;

  IF passed<>12 THEN RAISE EXCEPTION 'Only % of 12 checks ran',passed; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE '% December 22 security checks passed; all fixtures rolled back',passed;
 END;
END $tests$;
