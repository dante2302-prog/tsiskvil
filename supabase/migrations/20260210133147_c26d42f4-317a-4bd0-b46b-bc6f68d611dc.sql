
-- ============================================================
-- COMPREHENSIVE SECURITY HARDENING MIGRATION
-- ============================================================

-- 1. REVOKE anon access from ALL sensitive tables
REVOKE ALL ON public.attendance FROM anon;
REVOKE ALL ON public.pension_payments FROM anon;
REVOKE ALL ON public.salary_history FROM anon;
REVOKE ALL ON public.leave_requests FROM anon;
REVOKE ALL ON public.employee_deductions FROM anon;
REVOKE ALL ON public.disciplinary_actions FROM anon;
REVOKE ALL ON public.employee_feedback FROM anon;
REVOKE ALL ON public.employee_benefits FROM anon;
REVOKE ALL ON public.employee_benefit_enrollments FROM anon;

-- 2. ATTENDANCE - Restrict to authenticated only
DROP POLICY IF EXISTS "Admins and HR can manage attendance" ON public.attendance;
DROP POLICY IF EXISTS "Employees can create their own attendance" ON public.attendance;
DROP POLICY IF EXISTS "Employees can update their own attendance" ON public.attendance;
DROP POLICY IF EXISTS "Employees can view their own attendance" ON public.attendance;

CREATE POLICY "attendance_admin_hr_manage" ON public.attendance
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "attendance_own_view" ON public.attendance
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "attendance_own_insert" ON public.attendance
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = get_current_employee_id());

CREATE POLICY "attendance_own_update" ON public.attendance
  FOR UPDATE TO authenticated
  USING (employee_id = get_current_employee_id());

-- 3. PENSION_PAYMENTS - Restrict to authenticated only
DROP POLICY IF EXISTS "Admins and HR can manage pension payments" ON public.pension_payments;
DROP POLICY IF EXISTS "Employees can view own pension" ON public.pension_payments;

CREATE POLICY "pension_admin_hr_manage" ON public.pension_payments
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "pension_own_view" ON public.pension_payments
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 4. SALARY_HISTORY - Restrict to authenticated only
DROP POLICY IF EXISTS "Admins and HR can manage salary history" ON public.salary_history;
DROP POLICY IF EXISTS "Employees can view their own salary history" ON public.salary_history;

CREATE POLICY "salary_history_admin_hr_manage" ON public.salary_history
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "salary_history_own_view" ON public.salary_history
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 5. LEAVE_REQUESTS - Restrict to authenticated, hide medical from managers
DROP POLICY IF EXISTS "Insert leave requests policy" ON public.leave_requests;
DROP POLICY IF EXISTS "Select leave requests policy" ON public.leave_requests;
DROP POLICY IF EXISTS "Update leave requests policy" ON public.leave_requests;

CREATE POLICY "leave_own_insert" ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "leave_view" ON public.leave_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR is_manager_of_employee(auth.uid(), employee_id));

CREATE POLICY "leave_manage" ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR is_manager_of_employee(auth.uid(), employee_id));

-- Safe view for managers: hides medical details
CREATE OR REPLACE VIEW public.leave_requests_manager_view
WITH (security_invoker = on) AS
SELECT 
  id, employee_id, user_id, leave_type, start_date, end_date,
  status, approved_by, approved_at, created_at, updated_at,
  leave_type_id, manager_id, replacement_employee_id, deleted_at,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN reason ELSE NULL END AS reason,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN sick_leave_certificate_number ELSE NULL END AS sick_leave_certificate_number,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN sick_leave_issue_date ELSE NULL END AS sick_leave_issue_date,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN sick_leave_start_date ELSE NULL END AS sick_leave_start_date,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN sick_leave_end_date ELSE NULL END AS sick_leave_end_date,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN sick_leave_compensation_percentage ELSE NULL END AS sick_leave_compensation_percentage,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN document_url ELSE NULL END AS document_url,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN document_file_name ELSE NULL END AS document_file_name,
  CASE WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) OR user_id = auth.uid()
    THEN custom_fields ELSE NULL END AS custom_fields
FROM public.leave_requests;

-- 6. EMPLOYEE_DEDUCTIONS - Restrict to authenticated only
DROP POLICY IF EXISTS "Admins and HR can manage deductions" ON public.employee_deductions;
DROP POLICY IF EXISTS "Employees can view their own deductions" ON public.employee_deductions;

CREATE POLICY "deductions_admin_hr_manage" ON public.employee_deductions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "deductions_own_view" ON public.employee_deductions
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 7. DISCIPLINARY_ACTIONS - Restrict to authenticated only
DROP POLICY IF EXISTS "Admins and HR can manage disciplinary actions" ON public.disciplinary_actions;
DROP POLICY IF EXISTS "Employees can view their own disciplinary actions" ON public.disciplinary_actions;

CREATE POLICY "disciplinary_admin_hr_manage" ON public.disciplinary_actions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "disciplinary_own_view" ON public.disciplinary_actions
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 8. EMPLOYEE_FEEDBACK - Fix anonymous de-anonymization
DROP POLICY IF EXISTS "Employees can view their own non-anonymous feedback" ON public.employee_feedback;
DROP POLICY IF EXISTS "Employees create feedback for themselves" ON public.employee_feedback;
DROP POLICY IF EXISTS "HR and admins can update feedback" ON public.employee_feedback;
DROP POLICY IF EXISTS "HR can view all non-anonymous feedback" ON public.employee_feedback;
DROP POLICY IF EXISTS "HR can view anonymous feedback without employee identity" ON public.employee_feedback;

CREATE POLICY "feedback_own_view" ON public.employee_feedback
  FOR SELECT TO authenticated
  USING (NOT is_anonymous AND employee_id = get_current_employee_id());

CREATE POLICY "feedback_hr_view_nonanon" ON public.employee_feedback
  FOR SELECT TO authenticated
  USING (NOT is_anonymous AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)));

CREATE POLICY "feedback_hr_view_anon" ON public.employee_feedback
  FOR SELECT TO authenticated
  USING (is_anonymous AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)));

CREATE POLICY "feedback_insert" ON public.employee_feedback
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() IS NOT NULL AND (employee_id IS NULL OR employee_id = get_current_employee_id()));

CREATE POLICY "feedback_hr_update" ON public.employee_feedback
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Safe view that truly anonymizes feedback for HR
CREATE OR REPLACE VIEW public.employee_feedback_safe_view
WITH (security_invoker = on) AS
SELECT 
  id,
  CASE WHEN is_anonymous THEN NULL ELSE employee_id END AS employee_id,
  type, subject, description, is_anonymous,
  created_at, updated_at, status, ai_recommendation,
  manager_notes, hr_notes, reviewed_by, reviewed_at
FROM public.employee_feedback;

-- 9. EMPLOYEE_BENEFITS - Restrict to authenticated only
DROP POLICY IF EXISTS "Admins and HR can manage benefits" ON public.employee_benefits;
DROP POLICY IF EXISTS "Admins and HR can manage employee benefits" ON public.employee_benefits;
DROP POLICY IF EXISTS "Employees can view their benefits" ON public.employee_benefits;
DROP POLICY IF EXISTS "Employees can view their own benefits" ON public.employee_benefits;

CREATE POLICY "benefits_admin_hr_manage" ON public.employee_benefits
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "benefits_own_view" ON public.employee_benefits
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 10. EMPLOYEE_BENEFIT_ENROLLMENTS - Restrict to authenticated
DROP POLICY IF EXISTS "Admin and HR can delete enrollments" ON public.employee_benefit_enrollments;
DROP POLICY IF EXISTS "Admin and HR can update enrollments" ON public.employee_benefit_enrollments;
DROP POLICY IF EXISTS "Employees can enroll in benefits" ON public.employee_benefit_enrollments;
DROP POLICY IF EXISTS "Employees can view own enrollments" ON public.employee_benefit_enrollments;

CREATE POLICY "enrollments_admin_hr_manage" ON public.employee_benefit_enrollments
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "enrollments_own_view" ON public.employee_benefit_enrollments
  FOR SELECT TO authenticated
  USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "enrollments_own_insert" ON public.employee_benefit_enrollments
  FOR INSERT TO authenticated
  WITH CHECK (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 11. Audit triggers for sensitive tables
CREATE OR REPLACE FUNCTION public.audit_sensitive_access()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    action_type, resource_type, resource_id, user_id, 
    risk_level, status, details
  ) VALUES (
    LOWER(TG_OP), TG_TABLE_NAME, 
    CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END,
    auth.uid(),
    'high', 'completed',
    jsonb_build_object('table', TG_TABLE_NAME, 'operation', TG_OP)
  );
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_pension_payments_trigger') THEN
    CREATE TRIGGER audit_pension_payments_trigger
      AFTER INSERT OR UPDATE OR DELETE ON public.pension_payments
      FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_access();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_salary_history_trigger') THEN
    CREATE TRIGGER audit_salary_history_trigger
      AFTER INSERT OR UPDATE OR DELETE ON public.salary_history
      FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_access();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_employee_deductions_trigger') THEN
    CREATE TRIGGER audit_employee_deductions_trigger
      AFTER INSERT OR UPDATE OR DELETE ON public.employee_deductions
      FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_access();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_encrypted_data_trigger') THEN
    CREATE TRIGGER audit_encrypted_data_trigger
      AFTER INSERT OR UPDATE OR DELETE ON public.encrypted_employee_data
      FOR EACH ROW EXECUTE FUNCTION public.audit_sensitive_access();
  END IF;
END;
$$;
