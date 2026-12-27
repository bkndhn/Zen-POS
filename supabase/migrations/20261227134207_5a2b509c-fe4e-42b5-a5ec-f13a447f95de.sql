ALTER TABLE public.client_webhook_endpoints ADD COLUMN IF NOT EXISTS approved_url text;

-- Only the platform approval function (runs as the table owner) may set the approved address.
CREATE OR REPLACE FUNCTION public.guard_webhook_destination_approval()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.approved_url := NULL;
    ELSE
      NEW.approved_url := OLD.approved_url;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_webhook_destination_approval ON public.client_webhook_endpoints;
CREATE TRIGGER trg_webhook_destination_approval
BEFORE INSERT OR UPDATE ON public.client_webhook_endpoints
FOR EACH ROW EXECUTE FUNCTION public.guard_webhook_destination_approval();

-- Platform admin sees only which shop asked for which address.
CREATE OR REPLACE FUNCTION public.super_admin_list_webhook_destinations()
RETURNS TABLE(endpoint_id uuid, shop_name text, url text, approved boolean, requested_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_super_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Not authorised' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT e.id, COALESCE(NULLIF(p.hotel_name, ''), p.name)::text, e.url,
         (e.approved_url IS NOT NULL AND e.approved_url = e.url), e.updated_at
  FROM public.client_webhook_endpoints e
  JOIN public.profiles p ON p.id = e.admin_id
  ORDER BY (e.approved_url IS NOT NULL AND e.approved_url = e.url), e.updated_at DESC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.super_admin_set_webhook_destination(p_endpoint_id uuid, p_url text, p_approve boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_count integer;
BEGIN
  IF auth.uid() IS NULL OR public.is_super_admin() IS NOT TRUE THEN
    RAISE EXCEPTION 'Not authorised' USING ERRCODE = '42501';
  END IF;
  -- p_url must be the address the admin was shown, so a change made meanwhile is never approved unseen.
  UPDATE public.client_webhook_endpoints
     SET approved_url = CASE WHEN p_approve THEN url ELSE NULL END
   WHERE id = p_endpoint_id AND url = p_url;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 THEN
    RAISE EXCEPTION 'This address was changed. Refresh and check it again.' USING ERRCODE = 'P0001';
  END IF;
  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.super_admin_list_webhook_destinations() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.super_admin_set_webhook_destination(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_list_webhook_destinations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.super_admin_set_webhook_destination(uuid, text, boolean) TO authenticated;