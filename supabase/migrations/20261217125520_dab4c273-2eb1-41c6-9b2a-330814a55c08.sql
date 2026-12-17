CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  price_per_month integer NOT NULL DEFAULT 0,
  max_branches integer NOT NULL DEFAULT 1,
  max_sub_users integer NOT NULL DEFAULT 5,
  features text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  is_popular boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_plans_name_len CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  CONSTRAINT subscription_plans_desc_len CHECK (description IS NULL OR char_length(description) <= 300),
  CONSTRAINT subscription_plans_price CHECK (price_per_month BETWEEN 0 AND 1000000),
  CONSTRAINT subscription_plans_branches CHECK (max_branches BETWEEN 1 AND 1000),
  CONSTRAINT subscription_plans_users CHECK (max_sub_users BETWEEN 0 AND 10000),
  CONSTRAINT subscription_plans_features CHECK (coalesce(array_length(features, 1), 0) <= 30 AND char_length(array_to_string(features, '')) <= 3000)
);
CREATE UNIQUE INDEX subscription_plans_name_key ON public.subscription_plans (lower(btrim(name)));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscription_plans TO authenticated;
GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in accounts view active plans" ON public.subscription_plans
  FOR SELECT TO authenticated USING (is_active OR public.is_super_admin());
CREATE POLICY "Super admin adds plans" ON public.subscription_plans
  FOR INSERT TO authenticated WITH CHECK (public.is_super_admin());
CREATE POLICY "Super admin edits plans" ON public.subscription_plans
  FOR UPDATE TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());
CREATE POLICY "Super admin deletes plans" ON public.subscription_plans
  FOR DELETE TO authenticated USING (public.is_super_admin());

CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.subscription_plan_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  plan_name text NOT NULL,
  price_per_month integer NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  requested_by uuid,
  decided_by uuid,
  decided_at timestamptz,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_plan_requests_status CHECK (status IN ('pending','approved','rejected','cancelled'))
);
CREATE INDEX subscription_plan_requests_admin_idx ON public.subscription_plan_requests (admin_id, created_at DESC);
CREATE INDEX subscription_plan_requests_plan_idx ON public.subscription_plan_requests (plan_id);
CREATE UNIQUE INDEX subscription_plan_requests_one_pending ON public.subscription_plan_requests (admin_id) WHERE status = 'pending';

GRANT SELECT ON public.subscription_plan_requests TO authenticated;
GRANT ALL ON public.subscription_plan_requests TO service_role;
ALTER TABLE public.subscription_plan_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Shops view own plan requests, super admin all" ON public.subscription_plan_requests
  FOR SELECT TO authenticated
  USING (admin_id = public.get_my_profile_id() OR admin_id = public.get_my_admin_id() OR public.is_super_admin());

CREATE TRIGGER update_subscription_plan_requests_updated_at BEFORE UPDATE ON public.subscription_plan_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.request_subscription_plan(p_plan_id uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me public.profiles%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
  v_branches integer;
  v_users integer;
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_me FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
  IF v_me.id IS NULL OR v_me.role::text <> 'admin' OR coalesce(v_me.status::text, 'active') <> 'active' THEN
    RAISE EXCEPTION 'Only the active shop owner can choose a plan';
  END IF;
  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = p_plan_id AND is_active;
  IF v_plan.id IS NULL THEN RAISE EXCEPTION 'This plan is no longer available'; END IF;

  SELECT count(*) INTO v_branches FROM public.branches WHERE admin_id = v_me.id AND coalesce(is_active, true);
  SELECT count(*) INTO v_users FROM public.profiles
    WHERE admin_id = v_me.id AND role::text = 'user' AND coalesce(status::text, 'active') <> 'deleted';
  IF v_branches > v_plan.max_branches THEN
    RAISE EXCEPTION 'This plan allows % branch(es) but you have % active', v_plan.max_branches, v_branches;
  END IF;
  IF v_users > v_plan.max_sub_users THEN
    RAISE EXCEPTION 'This plan allows % staff login(s) but you have %', v_plan.max_sub_users, v_users;
  END IF;

  UPDATE public.subscription_plan_requests SET status = 'cancelled'
    WHERE admin_id = v_me.id AND status = 'pending';
  INSERT INTO public.subscription_plan_requests (admin_id, plan_id, plan_name, price_per_month, requested_by)
    VALUES (v_me.id, v_plan.id, v_plan.name, v_plan.price_per_month, v_me.id)
    RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_subscription_plan_request()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me public.profiles%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT * INTO v_me FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
  IF v_me.id IS NULL OR v_me.role::text <> 'admin' OR coalesce(v_me.status::text, 'active') <> 'active' THEN
    RAISE EXCEPTION 'Only the active shop owner can change the plan request';
  END IF;
  UPDATE public.subscription_plan_requests SET status = 'cancelled'
    WHERE admin_id = v_me.id AND status = 'pending';
END;
$$;

CREATE OR REPLACE FUNCTION public.decide_subscription_plan_request(p_request_id uuid, p_approve boolean, p_note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_req public.subscription_plan_requests%ROWTYPE;
  v_plan public.subscription_plans%ROWTYPE;
BEGIN
  IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'Only Super Admin can decide plan requests'; END IF;
  SELECT * INTO v_req FROM public.subscription_plan_requests WHERE id = p_request_id FOR UPDATE;
  IF v_req.id IS NULL THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF v_req.status <> 'pending' THEN RAISE EXCEPTION 'This request was already %', v_req.status; END IF;

  IF p_approve THEN
    SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_req.plan_id;
    IF v_plan.id IS NULL THEN RAISE EXCEPTION 'The plan was deleted; decline this request instead'; END IF;
    UPDATE public.profiles
      SET subscription_plan = v_plan.name,
          subscription_amount = v_plan.price_per_month,
          max_branches = v_plan.max_branches,
          max_sub_users = v_plan.max_sub_users,
          multi_branch_enabled = (v_plan.max_branches > 1) OR multi_branch_enabled
      WHERE id = v_req.admin_id AND role::text = 'admin';
    IF NOT FOUND THEN RAISE EXCEPTION 'Shop account not found'; END IF;
  END IF;

  UPDATE public.subscription_plan_requests
    SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
        plan_name = coalesce(v_plan.name, plan_name),
        price_per_month = coalesce(v_plan.price_per_month, price_per_month),
        decided_by = public.get_my_profile_id(),
        decided_at = now(),
        decision_note = nullif(left(btrim(coalesce(p_note, '')), 200), '')
    WHERE id = p_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_subscription_plan(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_subscription_plan_request() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decide_subscription_plan_request(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_subscription_plan(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_subscription_plan_request() TO authenticated;
GRANT EXECUTE ON FUNCTION public.decide_subscription_plan_request(uuid, boolean, text) TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.subscription_plans;
ALTER PUBLICATION supabase_realtime ADD TABLE public.subscription_plan_requests;

INSERT INTO public.subscription_plans (name, description, price_per_month, max_branches, max_sub_users, features, is_popular, sort_order) VALUES
  ('Standard', 'One shop, one counter team.', 999, 1, 5,
   ARRAY['Billing and receipts','Kitchen tickets and kitchen screen','Table and QR ordering','Stock and purchases','Reports and shift closing'], false, 1),
  ('Premium', 'For shops with a second branch.', 1999, 2, 10,
   ARRAY['Everything in Standard','2 branches under one login','Branch-wise reports','Stock transfer between branches'], true, 2);