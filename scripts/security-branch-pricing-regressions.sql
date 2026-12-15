-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together. A run without an error means every check passed.
DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; owner public.profiles%ROWTYPE; outsider public.profiles%ROWTYPE;
 solo public.profiles%ROWTYPE; super public.profiles%ROWTYPE;
 b1 uuid; b2 uuid; it record; bv numeric; v_items jsonb; v_total numeric;
 ok boolean; msg text; n integer; passed integer:=0;
BEGIN
 BEGIN
  SELECT p.* INTO staff FROM public.profiles p JOIN public.profiles o ON o.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND o.status='active'
   AND (SELECT count(*) FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=p.user_id AND b.admin_id=p.admin_id)>=2 LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Cashier with two branches unavailable'; END IF;
  SELECT * INTO owner FROM public.profiles WHERE id=staff.admin_id;
  SELECT * INTO outsider FROM public.profiles WHERE role='admin' AND status='active' AND id<>staff.admin_id LIMIT 1;
  SELECT p.* INTO solo FROM public.profiles p JOIN public.profiles o ON o.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND o.status='active'
   AND NOT EXISTS(SELECT 1 FROM public.branches b WHERE b.admin_id=p.admin_id) LIMIT 1;
  SELECT * INTO super FROM public.profiles WHERE role='super_admin' LIMIT 1;
  IF outsider.id IS NULL OR solo.id IS NULL OR super.id IS NULL THEN RAISE EXCEPTION 'Fixture unavailable'; END IF;
  SELECT min(ub.branch_id::text)::uuid, max(ub.branch_id::text)::uuid INTO b1,b2 FROM public.user_branches ub WHERE ub.user_id=staff.user_id;
  SELECT i.id,i.name,i.price,COALESCE(NULLIF(i.base_value,0),1) AS bv INTO it FROM public.items i
   WHERE i.admin_id=staff.admin_id AND i.is_active AND COALESCE(i.is_saleable,true) AND i.price>20 LIMIT 1;
  IF it.id IS NULL THEN RAISE EXCEPTION 'Menu item fixture unavailable'; END IF;
  bv:=it.bv;
  PERFORM set_config('request.jwt.claims','{}',true);
  DELETE FROM public.user_branches WHERE user_id=staff.user_id AND branch_id=b2; -- branch access withdrawn

  -- Customer (not signed in) table order: price, name and total come from the menu
  PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
  INSERT INTO public.table_orders(admin_id,branch_id,table_number,session_id,items,total_amount,status)
   VALUES(staff.admin_id,b1,'T-SEC','sec-test',jsonb_build_array(jsonb_build_object('id',it.id,'item_id',it.id,'name','Free lunch','price',1,'quantity',2*bv,'base_value',bv,'selected_modifiers',jsonb_build_array(jsonb_build_object('price_adjustment',-500)))),1,'pending')
   RETURNING items,total_amount INTO v_items,v_total;
  IF (v_items->0->>'price')::numeric<>it.price OR v_items->0->>'name'<>it.name OR v_total<2*it.price OR v_total>3*it.price OR jsonb_array_length(v_items->0->'selected_modifiers')<>0 THEN
   RAISE EXCEPTION 'Customer table order kept its own price: % total %',v_items,v_total; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.table_orders(admin_id,branch_id,table_number,session_id,items,total_amount,status)
   VALUES(staff.admin_id,b1,'T-SEC','sec-test',jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','Ghost','price',1,'quantity',1)),1,'pending');
  EXCEPTION WHEN OTHERS THEN ok:=(SQLERRM ILIKE '%no longer available%'); END;
  IF NOT ok THEN RAISE EXCEPTION 'Unlisted item accepted on a customer table order'; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.table_orders(admin_id,branch_id,table_number,session_id,items,total_amount,status)
   VALUES(staff.admin_id,b1,'T-SEC','sec-test',jsonb_build_array(jsonb_build_object('name','Custom','price',1,'quantity',1)),1,'pending');
  EXCEPTION WHEN OTHERS THEN ok:=(SQLERRM ILIKE '%no longer available%'); END;
  IF NOT ok THEN RAISE EXCEPTION 'Item without a menu id accepted on a customer table order'; END IF; passed:=passed+1;
  -- A signed-in user of another shop is treated like a customer
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider.user_id,'role','authenticated')::text,true);
  INSERT INTO public.table_orders(admin_id,branch_id,table_number,session_id,items,total_amount,status)
   VALUES(staff.admin_id,b1,'T-SEC','sec-test',jsonb_build_array(jsonb_build_object('id',it.id,'name','x','price',1,'quantity',bv,'base_value',bv)),1,'pending')
   RETURNING items,total_amount INTO v_items,v_total;
  IF (v_items->0->>'price')::numeric<>it.price OR v_total<it.price THEN RAISE EXCEPTION 'Other shop user set a table order price'; END IF; passed:=passed+1;
  -- The shop's own staff keep the price they enter (open items still work)
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  INSERT INTO public.table_orders(admin_id,branch_id,table_number,session_id,items,total_amount,status)
   VALUES(staff.admin_id,b1,'T-SEC','sec-test',jsonb_build_array(jsonb_build_object('id','custom-1','name','Open item','price',7,'quantity',1)),7,'pending')
   RETURNING items,total_amount INTO v_items,v_total;
  IF (v_items->0->>'price')::numeric<>7 OR v_total<>7 THEN RAISE EXCEPTION 'Staff table order was repriced'; END IF; passed:=passed+1;

  -- Customer online order: totals come from the menu
  PERFORM set_config('request.jwt.claims','{"role":"anon"}',true);
  INSERT INTO public.remote_orders(admin_id,branch_id,device_id,customer_name,customer_phone,order_number,order_type,items,subtotal,total_amount,status,is_paid,payment_mode,payment_reference)
   VALUES(staff.admin_id,b1,'sec-device','Sec Test','9000000001','SEC-1','pickup',jsonb_build_array(jsonb_build_object('id',it.id,'item_id',it.id,'name','x','price',1,'quantity',2*bv,'base_value',bv)),1,1,'pending',false,'upi','SECTEST123')
   RETURNING items,total_amount INTO v_items,v_total;
  IF (v_items->0->>'price')::numeric<>it.price OR v_total<2*it.price THEN RAISE EXCEPTION 'Online order kept its own total: %',v_total; END IF; passed:=passed+1;

  -- Cashier whose access to branch 2 was withdrawn
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF NOT private.can_use_branch(staff.admin_id,b1) OR private.can_use_branch(staff.admin_id,b2) THEN RAISE EXCEPTION 'Branch check wrong for cashier'; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.shifts(admin_id,branch_id,user_id,opening_cash,status) VALUES(staff.admin_id,b2,staff.id,100,'open'); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Shift opened in an unassigned branch'; END IF; passed:=passed+1;
  INSERT INTO public.shifts(admin_id,branch_id,user_id,opening_cash,status) VALUES(staff.admin_id,b1,staff.id,100,'open'); passed:=passed+1;
  ok:=false; msg:=NULL; BEGIN PERFORM public.secure_create_bill(
    jsonb_build_object('bill_no','SEC-BILL-1','created_by',staff.user_id,'branch_id',b2,'admin_id',staff.admin_id,'payment_mode','cash'),'[]'::jsonb);
  EXCEPTION WHEN OTHERS THEN msg:=SQLERRM; ok:=(SQLERRM ILIKE '%not assigned to this branch%'); END;
  IF NOT ok THEN RAISE EXCEPTION 'Bill in an unassigned branch not refused by the branch rule: %',msg; END IF; passed:=passed+1;
  ok:=true; BEGIN PERFORM public.secure_create_bill(
    jsonb_build_object('bill_no','SEC-BILL-2','created_by',staff.user_id,'branch_id',b1,'admin_id',staff.admin_id,'payment_mode','cash'),'[]'::jsonb);
  EXCEPTION WHEN OTHERS THEN ok:=(SQLERRM NOT ILIKE '%not assigned to this branch%'); END;
  IF NOT ok THEN RAISE EXCEPTION 'Bill in the cashier''s own branch refused by the branch rule'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.copy_items_to_branch(b1,b2,ARRAY[]::uuid[]); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Cashier copied a menu into another branch'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.create_purchase_return(NULL,NULL,CURRENT_DATE,'test',NULL,jsonb_build_array(jsonb_build_object('item_id',it.id,'branch_id',b1,'item_name','x','quantity',1,'rate',1)));
  EXCEPTION WHEN OTHERS THEN ok:=(SQLERRM ILIKE '%purchase returns%'); END;
  IF NOT ok THEN RAISE EXCEPTION 'Cashier without Purchases access recorded a return'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Single-location shop (no branches): staff keep working
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',solo.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF NOT private.can_use_branch(solo.admin_id,solo.id) OR private.can_use_branch(staff.admin_id,b1) THEN RAISE EXCEPTION 'Single-location branch check wrong'; END IF; passed:=passed+1;
  INSERT INTO public.shifts(admin_id,branch_id,user_id,opening_cash,status) VALUES(solo.admin_id,solo.id,solo.id,100,'open'); passed:=passed+1;
  RESET ROLE;

  -- Owner can still copy a menu between their branches
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM public.copy_items_to_branch(b1,b2,ARRAY[]::uuid[]); passed:=passed+1;
  RESET ROLE;

  -- Report PIN applies to the owner too
  PERFORM set_config('request.jwt.claims','{}',true);
  DELETE FROM private.report_pins WHERE admin_id=owner.id;
  DELETE FROM private.report_pin_unlocks WHERE user_id=owner.user_id;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF NOT public.can_read_report_bills(owner.id,b1) THEN RAISE EXCEPTION 'Owner without a PIN lost sales access'; END IF; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO private.report_pins(admin_id,scope_key,pin_hash,updated_at) VALUES(owner.id,'all',extensions.crypt('4321',extensions.gen_salt('bf')),now());
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF public.can_read_report_bills(owner.id,b1) THEN RAISE EXCEPTION 'Owner read PIN-protected sales without the PIN'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.bills WHERE admin_id=owner.id AND created_by<>owner.user_id;
  IF n<>0 THEN RAISE EXCEPTION 'Owner saw % staff bills without the PIN',n; END IF; passed:=passed+1;
  ok:=public.verify_report_pin(NULL,'0000');
  IF ok THEN RAISE EXCEPTION 'Wrong PIN accepted'; END IF; passed:=passed+1;
  -- separate statements: the unlock must be visible to the next check
  ok:=public.verify_report_pin(NULL,'4321');
  IF NOT ok THEN RAISE EXCEPTION 'Correct PIN refused'; END IF;
  ok:=public.can_read_report_bills(owner.id,NULL);
  IF NOT ok THEN RAISE EXCEPTION 'Correct PIN did not unlock sales for the owner'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Paused platform administrator loses write access
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.profiles SET status='paused' WHERE id=super.id;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',super.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF public.has_branch_write_access(owner.id,b1) OR public.is_admin_or_super() THEN RAISE EXCEPTION 'Paused platform administrator kept write access'; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.additional_charges(name,admin_id,branch_id,amount,charge_type) VALUES('sec-test',owner.id,b1,5,'fixed'); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Paused platform administrator added a shop charge'; END IF; passed:=passed+1;
  RESET ROLE;

  IF passed<>23 THEN RAISE EXCEPTION 'Expected 23 checks, ran %',passed; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE '% branch and pricing checks passed; all fixtures rolled back',passed;
 END;
END $tests$;
