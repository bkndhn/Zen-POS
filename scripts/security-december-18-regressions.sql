-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together. A run without an error means every check passed.
DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; owner public.profiles%ROWTYPE; super public.profiles%ROWTYPE;
 branch uuid; other_branch uuid:=gen_random_uuid(); exp uuid:=gen_random_uuid();
 n integer; total numeric; ok boolean; j jsonb; passed integer:=0;
BEGIN
 BEGIN
  SELECT p.* INTO staff FROM public.profiles p JOIN public.profiles o ON o.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND o.status='active'
   AND EXISTS(SELECT 1 FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=p.user_id AND b.admin_id=p.admin_id) LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Active cashier fixture unavailable'; END IF;
  SELECT * INTO owner FROM public.profiles WHERE id=staff.admin_id;
  SELECT * INTO super FROM public.profiles WHERE role='super_admin' LIMIT 1;
  IF super.id IS NULL THEN RAISE EXCEPTION 'Platform admin fixture unavailable'; END IF;
  SELECT ub.branch_id INTO branch FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=staff.user_id AND b.admin_id=staff.admin_id LIMIT 1;
  PERFORM set_config('request.jwt.claims','{}',true);
  -- Fixtures: cashier has only Billing; owner records a cash expense; a second branch the cashier is not in
  DELETE FROM public.user_permissions WHERE user_id=staff.user_id;
  INSERT INTO public.user_permissions(user_id,page_name,has_access) VALUES(staff.user_id,'billing',true);
  INSERT INTO public.expenses(id,admin_id,branch_id,created_by,expense_name,category,amount,date,payment_mode)
   VALUES(exp,staff.admin_id,branch,owner.user_id,'ZZ test','ZZ',321,(now() AT TIME ZONE 'Asia/Kolkata')::date,'cash');
  UPDATE public.profiles SET max_branches=coalesce(max_branches,1)+1 WHERE id=owner.id;
  INSERT INTO public.branches(id,admin_id,name) VALUES(other_branch,staff.admin_id,'ZZ other branch');
  INSERT INTO public.shop_settings(user_id,branch_id) VALUES(owner.user_id,other_branch);

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.expenses WHERE id=exp;
  IF n<>0 THEN RAISE EXCEPTION 'Cashier read a colleague''s recent expense'; END IF; passed:=passed+1;
  total:=public.get_shift_cash_paid_out(branch,now()-interval '1 hour',NULL);
  IF total<321 THEN RAISE EXCEPTION 'Drawer total misses cash paid out: %',total; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.get_shift_cash_paid_out(other_branch,now()-interval '1 hour',NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Cashier tallied another branch drawer'; END IF; passed:=passed+1;
  IF public.get_bill_archive_status() IS NOT NULL THEN RAISE EXCEPTION 'Staff saw bill storage status'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.get_branch_scoped_shop_settings(owner.user_id,other_branch);
  IF n<>0 THEN RAISE EXCEPTION 'Staff read settings of a branch they are not in'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.get_branch_scoped_shop_settings(owner.user_id,branch);
  IF n<>1 THEN RAISE EXCEPTION 'Staff lost settings of their own branch'; END IF; passed:=passed+1;
  IF has_function_privilege('authenticated','public.secure_create_bill(uuid,uuid,text,jsonb,numeric,numeric,numeric,text,text,text,text,text,text,text,text,jsonb,numeric,jsonb)','execute')
   THEN RAISE EXCEPTION 'Old bill entry point still callable'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Staff with the Expenses page keep seeing the shop's expenses
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.user_permissions(user_id,page_name,has_access) VALUES(staff.user_id,'expenses',true);
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.expenses WHERE id=exp;
  IF n<>1 THEN RAISE EXCEPTION 'Expenses page staff lost the shop expenses'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Owner still sees everything
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.expenses WHERE id=exp;
  IF n<>1 THEN RAISE EXCEPTION 'Owner lost own shop expenses'; END IF; passed:=passed+1;
  IF public.get_bill_archive_status() IS NULL THEN RAISE EXCEPTION 'Owner lost bill storage status'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.get_branch_scoped_shop_settings(owner.user_id,other_branch);
  IF n<>1 THEN RAISE EXCEPTION 'Owner lost branch settings'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Platform admin never reads shop expenses; a paused one reads nothing at all
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',super.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.expenses WHERE id=exp;
  IF n<>0 THEN RAISE EXCEPTION 'Platform admin read a shop expense'; END IF; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.profiles SET status='paused' WHERE id=super.id;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',super.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  IF public.has_branch_read_access(staff.admin_id,branch) THEN RAISE EXCEPTION 'Paused platform admin kept read access'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.items WHERE admin_id=staff.admin_id;
  IF n<>0 THEN RAISE EXCEPTION 'Paused platform admin read a shop menu'; END IF; passed:=passed+1;
  RESET ROLE;

  IF passed<>14 THEN RAISE EXCEPTION 'Only % of 14 checks ran',passed; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE '% December 18 security checks passed; all fixtures rolled back',passed;
 END;
END $tests$;
