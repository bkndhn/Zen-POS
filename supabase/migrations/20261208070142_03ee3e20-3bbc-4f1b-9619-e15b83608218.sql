-- Run through the migration tool. Every fixture and attempted write is rolled
-- back, including notifications and audit rows; no settled record is touched.
DO $fix$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.secure_update_bill(uuid,jsonb,jsonb)'::regprocedure) INTO d;
 IF position('bi.item_id=item_id AND abs(bi.price-price)' in d)=0 THEN RAISE EXCEPTION 'Bill edit guard context mismatch'; END IF;
 d := replace(d,'bi.item_id=item_id AND abs(bi.price-price)', 'bi.item_id=(line->>''item_id'')::uuid AND abs(bi.price-(line->>''price'')::numeric)');
 EXECUTE d;
END $fix$;

DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; platform public.profiles%ROWTYPE; paused public.profiles%ROWTYPE;
 branch uuid; item uuid := gen_random_uuid(); bill uuid := gen_random_uuid(); result jsonb;
 count_rows int; passed int := 0;
BEGIN
 BEGIN
  SELECT p.* INTO staff FROM public.profiles p JOIN public.user_branches ub ON ub.user_id=p.user_id
   JOIN public.branches br ON br.id=ub.branch_id AND br.admin_id=p.admin_id
   JOIN public.profiles owner ON owner.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND owner.status='active'
   AND lower(coalesce(owner.subscription_status,'active')) NOT IN ('expired','cancelled','canceled','suspended','inactive')
   AND (owner.subscription_end_date IS NULL OR owner.subscription_end_date>now()) LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Active staff fixture unavailable'; END IF;
  SELECT ub.branch_id INTO branch FROM public.user_branches ub JOIN public.branches br ON br.id=ub.branch_id
   WHERE ub.user_id=staff.user_id AND br.admin_id=staff.admin_id LIMIT 1;
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.items(id,name,price,admin_id,branch_id,unlimited_stock,base_value)
   VALUES(item,'Security regression fixture',100,staff.admin_id,branch,true,2);
  INSERT INTO public.bills(id,bill_no,admin_id,branch_id,created_by,total_amount,payment_mode,additional_charges)
   VALUES(bill,'SECURITY-TEST-'||bill,staff.admin_id,branch,staff.user_id,50,'cash','[]');
  INSERT INTO public.bill_items(bill_id,item_id,price,quantity,total,base_value)
   VALUES(bill,item,100,1,50,2);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;

  BEGIN
   PERFORM public.link_auth_provider('email','unverified-security-fixture@example.invalid');
   RAISE EXCEPTION 'Unverified login accepted';
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'This login is not verified for your account' THEN RAISE; END IF;
  END; passed := passed+1;
  BEGIN
   UPDATE public.bills SET total_amount=1 WHERE id=bill;
   RAISE EXCEPTION 'Staff changed a bill total directly';
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'Bill amounts can only be changed through the bill edit screen' THEN RAISE; END IF;
  END; passed := passed+1;
  BEGIN
   UPDATE public.bill_items SET price=1,total=1 WHERE bill_id=bill;
   RAISE EXCEPTION 'Staff changed a bill line directly';
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'Bill lines can only be changed through checkout or the bill edit screen' THEN RAISE; END IF;
  END; passed := passed+1;

  result := public.secure_update_bill(bill,'{"discount":0,"total_amount":1,"total_tax":999}',
   jsonb_build_array(jsonb_build_object('item_id',item,'quantity',1,'price',100,'total',1,'base_value',999)));
  IF (result->>'total_amount')::numeric<>50 THEN RAISE EXCEPTION 'Forged bill or pricing base was trusted'; END IF;
  SELECT count(*) INTO count_rows FROM public.bill_items WHERE bill_id=bill AND total=50 AND base_value=2;
  IF count_rows<>1 THEN RAISE EXCEPTION 'Saved line does not match the canonical total'; END IF;
  passed := passed+1;
  BEGIN
   PERFORM public.secure_update_bill(bill,'{"discount":11}',jsonb_build_array(jsonb_build_object('item_id',item,'quantity',1,'price',100,'total',50)));
   RAISE EXCEPTION 'Staff discount limit bypassed';
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'Discount exceeds the 20 percent staff limit' THEN RAISE; END IF;
  END; passed := passed+1;
  BEGIN
   PERFORM public.secure_update_bill(bill,'{"discount":0}',jsonb_build_array(jsonb_build_object('item_id',item,'quantity',1,'price',1,'total',1)));
   RAISE EXCEPTION 'Staff changed the approved item price';
  EXCEPTION WHEN raise_exception THEN
   IF SQLERRM<>'Staff must use the approved item price' THEN RAISE; END IF;
  END; passed := passed+1;
  UPDATE public.bills SET kitchen_status='preparing' WHERE id=bill;
  SELECT count(*) INTO count_rows FROM public.bills WHERE id=bill AND kitchen_status='preparing';
  IF count_rows<>1 THEN RAISE EXCEPTION 'Kitchen status updates were blocked'; END IF;
  passed := passed+1;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  BEGIN
   PERFORM public.copy_items_to_branch(branch,branch,ARRAY[item]);
   RAISE EXCEPTION 'Profile-less user passed item-copy authorization';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Not authorized' THEN RAISE; END IF;
  END; passed := passed+1;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims','{}',true);
  BEGIN
   INSERT INTO public.additional_charges(name,amount,charge_type,admin_id,branch_id)
   VALUES('Security negative fixture',-1,'fixed',staff.admin_id,branch);
   RAISE EXCEPTION 'Negative additional charge accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END; passed := passed+1;

  SELECT * INTO paused FROM public.profiles WHERE status='paused' LIMIT 1;
  IF paused.id IS NULL THEN RAISE EXCEPTION 'Paused account fixture unavailable'; END IF;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',paused.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  BEGIN
   UPDATE public.profiles SET status='active' WHERE id=paused.id;
   RAISE EXCEPTION 'Paused account reactivated itself';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'You cannot change your own account status' THEN RAISE; END IF;
  END; passed := passed+1;
  RESET ROLE;

  PERFORM set_config('request.jwt.claims','{}',true);
  SELECT * INTO platform FROM public.profiles WHERE role='super_admin' LIMIT 1;
  IF platform.id IS NULL THEN RAISE EXCEPTION 'Platform account fixture unavailable'; END IF;
  UPDATE public.profiles SET status='paused' WHERE id=platform.id;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',platform.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF public.is_super_admin() OR public.get_my_admin_id() IS NOT NULL THEN RAISE EXCEPTION 'Paused platform rights retained'; END IF;
  SELECT count(*) INTO count_rows FROM public.shifts;
  IF count_rows<>0 THEN RAISE EXCEPTION 'Paused platform account read shifts'; END IF;
  UPDATE public.shifts SET notes=notes;
  GET DIAGNOSTICS count_rows=ROW_COUNT;
  IF count_rows<>0 THEN RAISE EXCEPTION 'Paused platform account updated shifts'; END IF;
  BEGIN
   INSERT INTO public.shifts(admin_id,user_id) VALUES(platform.id,platform.user_id);
   RAISE EXCEPTION 'Paused platform account opened a shift';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  SELECT count(*) INTO count_rows FROM public.payment_mandates;
  IF count_rows<>0 THEN RAISE EXCEPTION 'Paused platform account read mandates'; END IF;
  passed := passed+5;
  RESET ROLE;
  RAISE EXCEPTION USING MESSAGE='security-regression-rollback',ERRCODE='ZX001';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN
  IF SQLERRM<>'security-regression-rollback' OR passed<>15 THEN RAISE; END IF;
 END;
 RAISE NOTICE '15 selected database security regression checks passed; all fixture changes rolled back';
END $tests$;