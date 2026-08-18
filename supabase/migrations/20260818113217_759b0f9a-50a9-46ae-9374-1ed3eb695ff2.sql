-- 1. Chat: only room creator can add participants
DROP POLICY IF EXISTS "Users can add themselves to rooms" ON public.chat_participants;
CREATE POLICY "Room creators can add participants"
ON public.chat_participants FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.chat_rooms r WHERE r.id = room_id AND r.created_by = auth.uid()));

-- 2. Deals: restrict read access
DROP POLICY IF EXISTS "Anyone authenticated can view deals" ON public.deals;
CREATE POLICY "Owners admins and HR can view deals"
ON public.deals FOR SELECT TO authenticated
USING (auth.uid() = created_by OR has_role(auth.uid(),'admin'::app_role) OR has_role(auth.uid(),'hr_manager'::app_role));

-- 3. Herio credentials: no hr_manager access
DROP POLICY IF EXISTS "Users manage own herio creds" ON public.herio_user_credentials;
CREATE POLICY "Users manage own herio creds"
ON public.herio_user_credentials FOR ALL TO authenticated
USING (user_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role))
WITH CHECK (user_id = auth.uid() OR has_role(auth.uid(),'admin'::app_role));

-- 4. Storage task-files upload ownership
DROP POLICY IF EXISTS "Users can upload files to their tasks" ON storage.objects;
CREATE POLICY "Users can upload files to their tasks"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'task-files'
  AND (
    has_role(auth.uid(),'admin'::app_role)
    OR has_role(auth.uid(),'hr_manager'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.tasks t
      JOIN public.employees e ON (e.id = t.assigned_to OR e.id = t.assigned_by)
      WHERE e.user_id = auth.uid() AND t.id::text = split_part(name,'/',1)
    )
  )
);

-- 5. Lock down SECURITY DEFINER functions in public schema
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.prosecdef
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.sig);
  END LOOP;
END $$;

-- Re-grant only functions the signed-in app actually calls
DO $$
DECLARE fname text; f record;
BEGIN
  FOREACH fname IN ARRAY ARRAY[
    'award_points','check_unsigned_documents','get_ai_cache','get_employee_directory',
    'get_user_email_by_id','has_any_admin','has_role','log_login_with_anomaly_check',
    'mark_password_changed','redeem_reward','search_knowledge_base','set_ai_cache',
    'soft_delete_record','restore_deleted_record','refresh_salary_benchmarks',
    'get_my_payroll_records','get_current_employee_id','get_user_branches',
    'get_user_primary_branch','can_view_employee','has_feature','has_custom_permission',
    'check_annual_leave_balance','check_password_strength','create_audit_log',
    'log_security_event','get_public_table_names'
  ]
  LOOP
    FOR f IN
      SELECT p.oid::regprocedure AS sig
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname='public' AND p.prosecdef AND p.proname = fname
    LOOP
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig);
    END LOOP;
  END LOOP;
END $$;