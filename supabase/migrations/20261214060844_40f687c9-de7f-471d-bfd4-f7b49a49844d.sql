ALTER FUNCTION public.record_safe_drop(uuid, numeric, text, text) SET SCHEMA private;
ALTER FUNCTION public.confirm_shift_float(uuid) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.record_safe_drop(uuid, numeric, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.confirm_shift_float(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.record_safe_drop(uuid, numeric, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.confirm_shift_float(uuid) TO authenticated;

CREATE FUNCTION public.record_safe_drop(p_shift_id uuid, p_amount numeric, p_taken_by text, p_note text DEFAULT NULL)
RETURNS uuid LANGUAGE sql SET search_path TO 'public'
AS $$ SELECT private.record_safe_drop(p_shift_id, p_amount, p_taken_by, p_note) $$;
CREATE FUNCTION public.confirm_shift_float(p_shift_id uuid)
RETURNS jsonb LANGUAGE sql SET search_path TO 'public'
AS $$ SELECT private.confirm_shift_float(p_shift_id) $$;
REVOKE ALL ON FUNCTION public.record_safe_drop(uuid, numeric, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.confirm_shift_float(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_safe_drop(uuid, numeric, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_shift_float(uuid) TO authenticated;