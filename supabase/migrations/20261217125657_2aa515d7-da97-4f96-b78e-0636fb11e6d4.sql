ALTER FUNCTION public.request_subscription_plan(uuid) SET SCHEMA private;
ALTER FUNCTION public.cancel_subscription_plan_request() SET SCHEMA private;
ALTER FUNCTION public.decide_subscription_plan_request(uuid, boolean, text) SET SCHEMA private;

REVOKE ALL ON FUNCTION private.request_subscription_plan(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.cancel_subscription_plan_request() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.decide_subscription_plan_request(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.request_subscription_plan(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.cancel_subscription_plan_request() TO authenticated;
GRANT EXECUTE ON FUNCTION private.decide_subscription_plan_request(uuid, boolean, text) TO authenticated;

CREATE FUNCTION public.request_subscription_plan(p_plan_id uuid) RETURNS uuid
LANGUAGE sql SECURITY INVOKER SET search_path = public
AS $$ SELECT private.request_subscription_plan(p_plan_id) $$;

CREATE FUNCTION public.cancel_subscription_plan_request() RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = public
AS $$ SELECT private.cancel_subscription_plan_request() $$;

CREATE FUNCTION public.decide_subscription_plan_request(p_request_id uuid, p_approve boolean, p_note text DEFAULT NULL) RETURNS void
LANGUAGE sql SECURITY INVOKER SET search_path = public
AS $$ SELECT private.decide_subscription_plan_request(p_request_id, p_approve, p_note) $$;

REVOKE ALL ON FUNCTION public.request_subscription_plan(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_subscription_plan_request() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decide_subscription_plan_request(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_subscription_plan(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_subscription_plan_request() TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_subscription_plan_request(uuid, boolean, text) TO authenticated;