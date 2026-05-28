CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_audit_deleted integer := 0;
  v_cache_deleted integer := 0;
  v_sensitive_deleted integer := 0;
BEGIN
  DELETE FROM public.audit_logs
  WHERE created_at < now() - interval '90 days'
    AND risk_level NOT IN ('critical');
  GET DIAGNOSTICS v_audit_deleted = ROW_COUNT;

  DELETE FROM public.audit_logs
  WHERE created_at < now() - interval '365 days';

  DELETE FROM public.ai_response_cache
  WHERE expires_at < now();
  GET DIAGNOSTICS v_cache_deleted = ROW_COUNT;

  BEGIN
    DELETE FROM public.sensitive_data_access_log
    WHERE accessed_at < now() - interval '180 days';
    GET DIAGNOSTICS v_sensitive_deleted = ROW_COUNT;
  EXCEPTION WHEN undefined_table THEN
    v_sensitive_deleted := 0;
  END;

  RETURN jsonb_build_object(
    'audit_logs_deleted', v_audit_deleted,
    'ai_cache_deleted', v_cache_deleted,
    'sensitive_logs_deleted', v_sensitive_deleted,
    'cleaned_at', now()
  );
END;
$function$;