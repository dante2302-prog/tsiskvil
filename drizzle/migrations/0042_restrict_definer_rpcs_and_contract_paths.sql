DO $$
DECLARE r record;
BEGIN
  -- Service-only / internal functions
  FOR r IN SELECT p.oid::regprocedure sig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('get_ai_cache','get_public_table_names','cleanup_old_audit_logs','apply_scheduled_employee_changes','check_login_anomaly')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', r.sig);
  END LOOP;
  -- Signed-in only
  FOR r IN SELECT p.oid::regprocedure sig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('create_audit_log','get_employee_directory','actual_overtime_for','can_manage_employee_photo','group_hours_used','group_limit_for','report_overtime_violation')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', r.sig);
  END LOOP;
  -- Trigger functions are never called directly
  FOR r IN SELECT p.oid::regprocedure sig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('detect_group_capacity_breach','enforce_group_manual_attendance_limit','enforce_group_shift_limit','enforce_overtime_vs_attendance','guard_public_candidate_insert','prevent_self_approval','protect_last_admin_role')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.sig);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.get_employee_directory()
 RETURNS TABLE(emp_id uuid, emp_full_name text, emp_position text, emp_department text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT e.id, e.full_name, e.position, e.department
  FROM public.employees e
  WHERE e.status = 'active' AND auth.uid() IS NOT NULL;
$function$;

CREATE OR REPLACE FUNCTION public.create_audit_log(_action_type text, _resource_type text, _resource_id text DEFAULT NULL::text, _details jsonb DEFAULT NULL::jsonb, _status text DEFAULT 'success'::text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _log_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.audit_logs (user_id, action_type, resource_type, resource_id, details, status)
  VALUES (auth.uid(), _action_type, _resource_type, _resource_id, _details, _status)
  RETURNING id INTO _log_id;
  RETURN _log_id;
END;
$function$;

DROP POLICY IF EXISTS "Contract owner or admin/HR can view contract files" ON storage.objects;
CREATE POLICY "Contract owner or admin/HR can view contract files" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'employee-contracts' AND (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  OR EXISTS (SELECT 1 FROM public.contracts c JOIN public.employees e ON e.id = c.employee_id
             WHERE e.user_id = auth.uid() AND c.file_url = objects.name)
));