-- =====================================================
-- SECURITY HARDENING: Remove duplicate policies and 
-- ensure all RLS policies target 'authenticated' role only
-- =====================================================

-- Step 1: EMPLOYEES table - remove duplicates and enforce authenticated-only
DROP POLICY IF EXISTS "Admins and HR can manage all employees" ON public.employees;
DROP POLICY IF EXISTS "Employees can update their own basic info" ON public.employees;

-- Recreate with authenticated role only
CREATE POLICY "admins_hr_manage_employees" ON public.employees
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "employees_update_own_basic" ON public.employees
FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Step 2: PAYROLL table - remove duplicates and public role
DROP POLICY IF EXISTS "Admins and HR can manage payroll" ON public.payroll;
DROP POLICY IF EXISTS "Employees view own payroll only" ON public.payroll;
DROP POLICY IF EXISTS "payroll_strict_access" ON public.payroll;

-- Single consolidated policy for payroll
CREATE POLICY "payroll_authenticated_access" ON public.payroll
FOR SELECT TO authenticated
USING (
  employee_id = get_current_employee_id() 
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "payroll_admin_hr_manage" ON public.payroll
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Step 3: COMPENSATION table - remove all duplicates
DROP POLICY IF EXISTS "Admins and HR can manage all compensations" ON public.compensation;
DROP POLICY IF EXISTS "Employees can view own compensation" ON public.compensation;
DROP POLICY IF EXISTS "Employees can view their own compensations" ON public.compensation;
DROP POLICY IF EXISTS "compensation_strict_access" ON public.compensation;

-- Single consolidated policy for compensation
CREATE POLICY "compensation_authenticated_view" ON public.compensation
FOR SELECT TO authenticated
USING (
  employee_id = get_current_employee_id() 
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "compensation_admin_hr_manage" ON public.compensation
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Step 4: ENCRYPTED_EMPLOYEE_DATA - already correct but ensure HR can also access
DROP POLICY IF EXISTS "Only admins can view encrypted data" ON public.encrypted_employee_data;
DROP POLICY IF EXISTS "Only admins can insert encrypted data" ON public.encrypted_employee_data;
DROP POLICY IF EXISTS "Only admins can update encrypted data" ON public.encrypted_employee_data;
DROP POLICY IF EXISTS "Only admins can delete encrypted data" ON public.encrypted_employee_data;

-- Strict admin/HR only access for encrypted data
CREATE POLICY "encrypted_data_view" ON public.encrypted_employee_data
FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "encrypted_data_insert" ON public.encrypted_employee_data
FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "encrypted_data_update" ON public.encrypted_employee_data
FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "encrypted_data_delete" ON public.encrypted_employee_data
FOR DELETE TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Step 5: Revoke all access from anon role on sensitive tables
REVOKE ALL ON public.employees FROM anon;
REVOKE ALL ON public.payroll FROM anon;
REVOKE ALL ON public.compensation FROM anon;
REVOKE ALL ON public.encrypted_employee_data FROM anon;

-- Step 6: Add audit trigger for encrypted data access
CREATE OR REPLACE FUNCTION public.audit_encrypted_data_access()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    action_type,
    resource_type,
    resource_id,
    user_id,
    details,
    risk_level,
    status
  ) VALUES (
    TG_OP,
    'encrypted_employee_data',
    COALESCE(NEW.id::text, OLD.id::text),
    auth.uid(),
    jsonb_build_object(
      'employee_id', COALESCE(NEW.employee_id, OLD.employee_id),
      'timestamp', now()
    ),
    'critical',
    'detected'
  );
  
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger if not exists
DROP TRIGGER IF EXISTS audit_encrypted_data_trigger ON public.encrypted_employee_data;
CREATE TRIGGER audit_encrypted_data_trigger
AFTER INSERT OR UPDATE OR DELETE ON public.encrypted_employee_data
FOR EACH ROW EXECUTE FUNCTION public.audit_encrypted_data_access();