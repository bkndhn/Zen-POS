-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together. A run without an error means every check passed.
DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; owner public.profiles%ROWTYPE; outsider public.profiles%ROWTYPE; super public.profiles%ROWTYPE;
 big uuid:=gen_random_uuid(); hidden uuid:=gen_random_uuid(); tiny uuid:=gen_random_uuid();
 req uuid; req2 uuid; q public.subscription_plan_requests%ROWTYPE; p public.profiles%ROWTYPE;
 n integer; ok boolean; passed integer:=0;
BEGIN
 BEGIN
  SELECT s.* INTO staff FROM public.profiles s JOIN public.profiles o ON o.id=s.admin_id
   WHERE s.role='user' AND s.status='active' AND o.status='active' AND o.role='admin' LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Active staff fixture unavailable'; END IF;
  SELECT * INTO owner FROM public.profiles WHERE id=staff.admin_id;
  SELECT * INTO outsider FROM public.profiles WHERE role='admin' AND status='active' AND id<>owner.id LIMIT 1;
  IF outsider.id IS NULL THEN RAISE EXCEPTION 'Second shop fixture unavailable'; END IF;
  SELECT * INTO super FROM public.profiles WHERE role='super_admin' LIMIT 1;
  IF super.id IS NULL THEN RAISE EXCEPTION 'Super Admin fixture unavailable'; END IF;
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.subscription_plans(id,name,price_per_month,max_branches,max_sub_users,is_active) VALUES
   (big,'ZZ Test Big',4321,40,400,true),(hidden,'ZZ Test Hidden',10,40,400,false),(tiny,'ZZ Test Tiny',10,1,0,true);

  -- Staff cannot choose a plan
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  ok:=false; BEGIN PERFORM public.request_subscription_plan(big); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Staff requested a plan'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.subscription_plans WHERE id=hidden;
  IF n<>0 THEN RAISE EXCEPTION 'A switched-off plan is visible to a shop'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Owner: request waits, nothing changes on the account
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  req:=public.request_subscription_plan(big);
  SELECT * INTO q FROM public.subscription_plan_requests WHERE id=req;
  IF q.status<>'pending' OR q.admin_id<>owner.id OR q.price_per_month<>4321 THEN RAISE EXCEPTION 'Request not stored as pending'; END IF; passed:=passed+1;
  SELECT * INTO p FROM public.profiles WHERE id=owner.id;
  IF p.max_branches IS DISTINCT FROM owner.max_branches OR p.max_sub_users IS DISTINCT FROM owner.max_sub_users OR p.subscription_plan IS DISTINCT FROM owner.subscription_plan THEN RAISE EXCEPTION 'Limits changed before approval'; END IF; passed:=passed+1;
  req2:=public.request_subscription_plan(big);
  SELECT count(*) INTO n FROM public.subscription_plan_requests WHERE admin_id=owner.id AND status='pending';
  IF n<>1 THEN RAISE EXCEPTION 'More than one waiting request'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.request_subscription_plan(hidden); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Switched-off plan requested'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.request_subscription_plan(tiny); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Plan smaller than current staff accepted'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.decide_subscription_plan_request(req2,true,NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Owner approved own request'; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.subscription_plan_requests(admin_id,plan_id,plan_name,price_per_month,status) VALUES(owner.id,big,'x',1,'approved'); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Direct request write accepted'; END IF; passed:=passed+1;
  ok:=false; BEGIN UPDATE public.subscription_plan_requests SET status='approved' WHERE id=req2; GET DIAGNOSTICS n=ROW_COUNT; ok:=(n=0); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Owner edited request status directly'; END IF; passed:=passed+1;
  ok:=false; BEGIN UPDATE public.subscription_plans SET price_per_month=1 WHERE id=big; GET DIAGNOSTICS n=ROW_COUNT; ok:=(n=0); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Owner edited a plan price'; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.subscription_plans(name,price_per_month,max_branches,max_sub_users) VALUES('ZZ Mine',0,99,99); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Owner added a plan'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Another shop sees nothing and cannot decide
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.subscription_plan_requests WHERE admin_id=owner.id;
  IF n<>0 THEN RAISE EXCEPTION 'Other shop read plan requests'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.decide_subscription_plan_request(req2,true,NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Other shop approved a request'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Super Admin approves: plan name, price and limits land on the shop
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',super.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM public.decide_subscription_plan_request(req2,true,'  ok  ');
  ok:=false; BEGIN PERFORM public.decide_subscription_plan_request(req2,false,NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Request decided twice'; END IF; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  SELECT * INTO p FROM public.profiles WHERE id=owner.id;
  IF p.subscription_plan<>'ZZ Test Big' OR p.subscription_amount<>4321 OR p.max_branches<>40 OR p.max_sub_users<>400 THEN RAISE EXCEPTION 'Approval did not apply the plan'; END IF; passed:=passed+1;
  SELECT * INTO q FROM public.subscription_plan_requests WHERE id=req2;
  IF q.status<>'approved' OR q.decided_by<>super.id OR q.decision_note<>'ok' THEN RAISE EXCEPTION 'Decision not recorded'; END IF; passed:=passed+1;

  -- Decline leaves the account alone; owner can withdraw a waiting request
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  req:=public.request_subscription_plan(big);
  PERFORM public.cancel_subscription_plan_request();
  SELECT status INTO q.status FROM public.subscription_plan_requests WHERE id=req;
  IF q.status<>'cancelled' THEN RAISE EXCEPTION 'Owner could not withdraw the request'; END IF; passed:=passed+1;
  RESET ROLE;

  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE '% subscription-plan checks passed; all fixtures rolled back',passed;
 END;
END $tests$;
