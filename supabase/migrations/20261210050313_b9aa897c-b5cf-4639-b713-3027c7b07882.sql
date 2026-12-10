DO $migration$
DECLARE f record; names text[] := ARRAY['get_kitchen_bills','get_service_bills','get_token_bills','set_bill_order_status','get_bill_number_seed','get_item_sales_lines','get_table_last_bill_kot']; args text;
BEGIN
  FOR f IN SELECT p.oid, p.proname, pg_get_function_arguments(p.oid) decl, pg_get_function_identity_arguments(p.oid) identity_args, pg_get_function_result(p.oid) result_type, p.proargnames, p.provolatile FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname=ANY(names)
  LOOP
    EXECUTE format('ALTER FUNCTION public.%I(%s) SET SCHEMA private', f.proname, f.identity_args);
    SELECT string_agg(quote_ident(a), ', ') INTO args FROM unnest(f.proargnames) a;
    EXECUTE format('CREATE FUNCTION public.%I(%s) RETURNS %s LANGUAGE sql %s SECURITY INVOKER SET search_path=public AS %L', f.proname, f.decl, f.result_type, CASE WHEN f.provolatile='s' THEN 'STABLE' ELSE 'VOLATILE' END, format('SELECT private.%I(%s)', f.proname, args));
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon', f.proname, f.identity_args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated, service_role', f.proname, f.identity_args);
    EXECUTE format('REVOKE ALL ON FUNCTION private.%I(%s) FROM PUBLIC, anon', f.proname, f.identity_args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION private.%I(%s) TO authenticated, service_role', f.proname, f.identity_args);
  END LOOP;
END;
$migration$;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;
-- Private tables remain inaccessible: usage does not grant table or function privileges.
