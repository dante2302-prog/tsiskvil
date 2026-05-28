-- ======================================
-- FIX CRITICAL SECURITY ISSUES
-- ======================================

-- 1. Fix audit_logs - only service role should insert
DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;

CREATE POLICY "Service role can insert audit logs" 
ON public.audit_logs 
FOR INSERT 
WITH CHECK (
  (SELECT current_setting('role')) = 'service_role'
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 2. Fix security_events - only admins/service role should insert
DROP POLICY IF EXISTS "System can insert security events" ON public.security_events;

CREATE POLICY "Service role can insert security events" 
ON public.security_events 
FOR INSERT 
WITH CHECK (
  (SELECT current_setting('role')) = 'service_role'
  OR has_role(auth.uid(), 'admin')
);

-- 3. Fix login_attempts - only service role should insert
DROP POLICY IF EXISTS "System can insert login attempts" ON public.login_attempts;

CREATE POLICY "Service role can insert login attempts" 
ON public.login_attempts 
FOR INSERT 
WITH CHECK (
  (SELECT current_setting('role')) = 'service_role'
  OR has_role(auth.uid(), 'admin')
);

-- 4. Fix account_lockouts - only admins should manage
DROP POLICY IF EXISTS "System can manage lockouts" ON public.account_lockouts;

CREATE POLICY "Admins can manage lockouts" 
ON public.account_lockouts 
FOR ALL 
USING (
  has_role(auth.uid(), 'admin')
);

-- Also allow service role to insert for automatic lockouts
CREATE POLICY "Service role can insert lockouts" 
ON public.account_lockouts 
FOR INSERT 
WITH CHECK (
  (SELECT current_setting('role')) = 'service_role'
);

-- 5. Fix user_roles visibility - only admins should see all roles
DROP POLICY IF EXISTS "Everyone can view roles" ON public.user_roles;

CREATE POLICY "Users can view their own role" 
ON public.user_roles 
FOR SELECT 
USING (
  user_id = auth.uid()
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 6. Fix employees table - restrict creation during signup
DROP POLICY IF EXISTS "Anyone can create employee during signup" ON public.employees;

CREATE POLICY "Admins and HR can create employees" 
ON public.employees 
FOR INSERT 
WITH CHECK (
  has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 7. Fix payroll visibility - only employee and HR (not managers)
DROP POLICY IF EXISTS "Employees can view their own payroll" ON public.payroll;

CREATE POLICY "Employees can view own payroll only" 
ON public.payroll 
FOR SELECT 
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 8. Fix salary_history visibility - only HR (not managers)
DROP POLICY IF EXISTS "Employees and managers can view history" ON public.employee_history;

CREATE POLICY "HR can view employee history" 
ON public.employee_history 
FOR SELECT 
USING (
  has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 9. Fix compensation visibility - only HR
DROP POLICY IF EXISTS "Employees can view their own compensation" ON public.compensation;

CREATE POLICY "Employees can view own compensation" 
ON public.compensation 
FOR SELECT 
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 10. Fix pension_payments visibility - only employee and HR
DROP POLICY IF EXISTS "Employees can view their own pension payments" ON public.pension_payments;

CREATE POLICY "Employees can view own pension" 
ON public.pension_payments 
FOR SELECT 
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- 11. Enable leaked password protection
-- Note: This requires Supabase dashboard configuration