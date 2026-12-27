-- Run with the connected database SQL tool. All fixtures and attempted writes
-- are rolled back together. A run without an error means every check passed.
DO $tests$
DECLARE
 owner public.profiles%ROWTYPE; super public.profiles%ROWTYPE;
 ep uuid; v text; ok boolean; n integer;
BEGIN
 BEGIN
  SELECT * INTO owner FROM public.profiles WHERE role='admin' AND status='active' LIMIT 1;
  SELECT * INTO super FROM public.profiles WHERE role='super_admin' LIMIT 1;
  IF owner.id IS NULL OR super.id IS NULL THEN RAISE EXCEPTION 'Owner or platform admin fixture unavailable'; END IF;

  -- 1. An owner cannot approve their own address when saving it
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.client_webhook_endpoints(admin_id,url,events,is_active,approved_url)
   VALUES(owner.id,'https://zz-test.example/hook','{bill.created}',true,'https://zz-test.example/hook') RETURNING id, approved_url INTO ep, v;
  IF v IS NOT NULL THEN RAISE EXCEPTION 'Owner approved their own address on save'; END IF;
  -- 2. ...or by editing it afterwards
  UPDATE public.client_webhook_endpoints SET approved_url=url WHERE id=ep RETURNING approved_url INTO v;
  IF v IS NOT NULL THEN RAISE EXCEPTION 'Owner approved their own address by editing'; END IF;
  -- 3. An owner cannot use the platform approval action
  ok:=false; BEGIN PERFORM public.super_admin_set_webhook_destination(ep,'https://zz-test.example/hook',true); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Not authorised%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Owner used the platform approval action'; END IF;
  ok:=false; BEGIN PERFORM public.super_admin_list_webhook_destinations(); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'Not authorised%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'Owner listed other shops addresses'; END IF;
  RESET ROLE;

  -- 4. The platform admin sees the request and can approve it
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',super.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.super_admin_list_webhook_destinations() WHERE endpoint_id=ep AND approved IS FALSE;
  IF n<>1 THEN RAISE EXCEPTION 'Platform admin could not see the waiting address'; END IF;
  -- 5. Approval is refused when the address shown is not the one saved
  ok:=false; BEGIN PERFORM public.super_admin_set_webhook_destination(ep,'https://stale.example/x',true); EXCEPTION WHEN OTHERS THEN ok:=SQLERRM LIKE 'This address was changed%'; END;
  IF NOT ok THEN RAISE EXCEPTION 'A stale address was approved'; END IF;
  PERFORM public.super_admin_set_webhook_destination(ep,'https://zz-test.example/hook',true);
  RESET ROLE;
  SELECT approved_url INTO v FROM public.client_webhook_endpoints WHERE id=ep;
  IF v IS DISTINCT FROM 'https://zz-test.example/hook' THEN RAISE EXCEPTION 'Platform approval was not saved'; END IF;

  -- 6. Changing the address afterwards leaves it unapproved
  PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',owner.user_id,'role','authenticated')::text,true);
  SET LOCAL ROLE authenticated;
  UPDATE public.client_webhook_endpoints SET url='https://zz-other.example/x', approved_url='https://zz-other.example/x' WHERE id=ep;
  RESET ROLE;
  SELECT count(*) INTO n FROM public.client_webhook_endpoints WHERE id=ep AND approved_url=url;
  IF n<>0 THEN RAISE EXCEPTION 'A changed address stayed approved'; END IF;

  RAISE EXCEPTION 'ZZ_ROLLBACK_OK';
 EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  IF SQLERRM <> 'ZZ_ROLLBACK_OK' THEN RAISE; END IF;
 END;
END
$tests$;
SELECT count(*) AS leftover FROM public.client_webhook_endpoints WHERE url LIKE 'https://zz-%';
