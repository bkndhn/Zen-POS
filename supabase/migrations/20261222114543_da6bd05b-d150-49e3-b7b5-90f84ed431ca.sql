CREATE OR REPLACE FUNCTION public.guard_purchase_tenant_refs()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_purchase_id uuid;
BEGIN
  IF NEW.supplier_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.suppliers s WHERE s.id = NEW.supplier_id AND s.admin_id = NEW.admin_id) THEN
    RAISE EXCEPTION 'Supplier not found';
  END IF;
  -- Only purchase returns carry a linked purchase; read it by name so purchases are not affected.
  IF TG_TABLE_NAME = 'purchase_returns' THEN
    v_purchase_id := NULLIF(to_jsonb(NEW)->>'purchase_id', '')::uuid;
    IF v_purchase_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.purchases p WHERE p.id = v_purchase_id AND p.admin_id = NEW.admin_id) THEN
      RAISE EXCEPTION 'Purchase not found';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;