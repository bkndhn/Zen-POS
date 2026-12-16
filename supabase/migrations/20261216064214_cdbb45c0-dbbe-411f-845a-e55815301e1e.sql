ALTER TABLE public.payment_gateway_credentials
  ADD COLUMN IF NOT EXISTS collect_channels text NOT NULL DEFAULT 'online';

ALTER TABLE public.payment_gateway_credentials
  DROP CONSTRAINT IF EXISTS payment_gateway_credentials_collect_channels_check;
ALTER TABLE public.payment_gateway_credentials
  ADD CONSTRAINT payment_gateway_credentials_collect_channels_check
  CHECK (collect_channels IN ('online', 'walkin', 'both', 'off'));

-- Tells signed-in shop staff where the shop's gateway is switched on. Returns no keys.
CREATE OR REPLACE FUNCTION private.get_gateway_channels()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'online', COALESCE(bool_or(c.collect_channels IN ('online', 'both')), false),
    'walkin', COALESCE(bool_or(c.collect_channels IN ('walkin', 'both')), false)
  )
  FROM public.payment_gateway_credentials c
  WHERE c.admin_id = public.get_my_admin_id()
    AND c.is_active = true;
$$;

REVOKE ALL ON FUNCTION private.get_gateway_channels() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_gateway_channels() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_gateway_channels()
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT private.get_gateway_channels();
$$;

REVOKE ALL ON FUNCTION public.get_gateway_channels() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_gateway_channels() TO authenticated;