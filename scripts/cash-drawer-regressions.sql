-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together. A run without an error means every check passed.
DO $tests$
DECLARE
 staff public.profiles%ROWTYPE; owner public.profiles%ROWTYPE; outsider public.profiles%ROWTYPE;
 branch uuid; shift1 uuid:=gen_random_uuid(); shift2 uuid:=gen_random_uuid(); recon uuid:=gen_random_uuid();
 r public.shift_reconciliations%ROWTYPE; d public.shift_safe_drops%ROWTYPE;
 result jsonb; n integer; ok boolean; passed integer:=0;
BEGIN
 BEGIN
  SELECT p.* INTO staff FROM public.profiles p JOIN public.profiles o ON o.id=p.admin_id
   WHERE p.role='user' AND p.status='active' AND o.status='active'
   AND EXISTS(SELECT 1 FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=p.user_id AND b.admin_id=p.admin_id) LIMIT 1;
  IF staff.id IS NULL THEN RAISE EXCEPTION 'Active cashier fixture unavailable'; END IF;
  SELECT * INTO owner FROM public.profiles WHERE id=staff.admin_id;
  SELECT * INTO outsider FROM public.profiles WHERE role='admin' AND status='active' AND id<>staff.admin_id LIMIT 1;
  IF outsider.id IS NULL THEN RAISE EXCEPTION 'Second shop fixture unavailable'; END IF;
  SELECT ub.branch_id INTO branch FROM public.user_branches ub JOIN public.branches b ON b.id=ub.branch_id WHERE ub.user_id=staff.user_id AND b.admin_id=staff.admin_id LIMIT 1;
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.shifts(id,admin_id,branch_id,user_id,opened_at,opening_cash,status) VALUES(shift1,staff.admin_id,branch,staff.id,now()-interval '2 hours',1000,'open');

  -- Cashier records a mid-shift safe drop
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  PERFORM public.record_safe_drop(shift1,500,'  Owner Ravi ','petty cash');
  SELECT * INTO d FROM public.shift_safe_drops WHERE shift_id=shift1;
  IF d.amount<>500 OR d.taken_by<>'Owner Ravi' OR d.recorded_by<>staff.id OR d.created_at IS NULL THEN RAISE EXCEPTION 'Safe drop not stored with amount, taker, recorder and time'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.record_safe_drop(shift1,0,'Owner',NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Zero safe drop accepted'; END IF; passed:=passed+1;
  ok:=false; BEGIN PERFORM public.record_safe_drop(shift1,100,'   ',NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Safe drop without a taker accepted'; END IF; passed:=passed+1;
  ok:=false; BEGIN INSERT INTO public.shift_safe_drops(admin_id,branch_id,shift_id,amount,taken_by) VALUES(staff.admin_id,branch,shift1,50,'x'); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Direct safe drop write accepted'; END IF; passed:=passed+1;
  ok:=false; BEGIN DELETE FROM public.shift_safe_drops WHERE shift_id=shift1; GET DIAGNOSTICS n=ROW_COUNT; ok:=(n=0); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Cashier deleted a safe drop'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Another shop cannot touch or see it
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',outsider.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  ok:=false; BEGIN PERFORM public.record_safe_drop(shift1,100,'Other shop',NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Other shop recorded a safe drop'; END IF; passed:=passed+1;
  SELECT count(*) INTO n FROM public.shift_safe_drops WHERE shift_id=shift1;
  IF n<>0 THEN RAISE EXCEPTION 'Other shop read safe drops'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Closing: the mid-shift total comes from recorded drops, never from the device
  PERFORM set_config('request.jwt.claims','{}',true);
  UPDATE public.shifts SET status='closed',closed_at=now()-interval '1 hour',actual_closing_cash=2000,expected_closing_cash=2000 WHERE id=shift1;
  INSERT INTO public.shift_reconciliations(id,admin_id,branch_id,shift_id,closed_by,closed_at,opening_cash,expected_cash,actual_cash,handover_float,mid_shift_safe_drops,float_accepted_by,float_accepted_amount)
   VALUES(recon,staff.admin_id,branch,shift1,staff.id,now()-interval '1 hour',1000,2000,2000,800,9999,staff.id,1);
  SELECT * INTO r FROM public.shift_reconciliations WHERE id=recon;
  IF r.mid_shift_safe_drops<>500 THEN RAISE EXCEPTION 'Closing record trusted a device-supplied drop total'; END IF; passed:=passed+1;
  IF r.float_accepted_by IS NOT NULL OR r.float_accepted_amount IS NOT NULL THEN RAISE EXCEPTION 'Float acceptance could be forged at close'; END IF; passed:=passed+1;

  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  ok:=false; BEGIN PERFORM public.record_safe_drop(shift1,100,'Owner',NULL); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'Safe drop accepted on a closed shift'; END IF; passed:=passed+1;
  RESET ROLE;

  -- Incoming cashier (the owner here) accepts the float on their own login
  PERFORM set_config('request.jwt.claims','{}',true);
  INSERT INTO public.shifts(id,admin_id,branch_id,user_id,opened_at,opening_cash,status) VALUES(shift2,staff.admin_id,branch,owner.id,now(),750,'open');
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',staff.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  ok:=false; BEGIN PERFORM public.confirm_shift_float(shift2); EXCEPTION WHEN OTHERS THEN ok:=true; END;
  IF NOT ok THEN RAISE EXCEPTION 'A cashier confirmed the float on someone else''s shift'; END IF; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  result:=public.confirm_shift_float(shift2);
  IF (result->>'accepted')::boolean IS NOT TRUE OR (result->>'accepted_amount')::numeric<>750 OR (result->>'previous_float')::numeric<>800 THEN RAISE EXCEPTION 'Float confirmation result wrong: %',result; END IF; passed:=passed+1;
  result:=public.confirm_shift_float(shift2);
  IF (result->>'accepted')::boolean IS NOT FALSE THEN RAISE EXCEPTION 'Float confirmed twice'; END IF; passed:=passed+1;
  RESET ROLE;
  PERFORM set_config('request.jwt.claims','{}',true);
  SELECT * INTO r FROM public.shift_reconciliations WHERE id=recon;
  IF r.float_accepted_by<>owner.id OR r.float_accepted_amount<>750 OR r.float_accepted_at IS NULL THEN RAISE EXCEPTION 'Float acceptance not stored under the signed-in cashier'; END IF; passed:=passed+1;

  RAISE EXCEPTION USING ERRCODE='ZX001',MESSAGE='rollback fixtures';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE '% cash-drawer checks passed; all fixtures rolled back',passed;
 END;
END $tests$;
