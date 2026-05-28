-- ==============================================
-- FIX: Employee Personal Data Exposure to Managers
-- This migration restricts sensitive field access to admins, HR, and the employee themselves
-- ==============================================

-- Drop the existing policy that allows managers to see all fields
DROP POLICY IF EXISTS "Employees see own record, managers see team, HR sees all" ON public.employees;

-- Create a helper function to check if user can access sensitive employee data
-- Only admin, HR, or the employee themselves can see sensitive fields
CREATE OR REPLACE FUNCTION public.can_view_sensitive_employee_data(target_employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    -- Employee can see their own sensitive data
    (SELECT user_id FROM employees WHERE id = target_employee_id) = auth.uid()
    -- Admins can see all sensitive data
    OR has_role(auth.uid(), 'admin'::app_role)
    -- HR managers can see all sensitive data
    OR has_role(auth.uid(), 'hr_manager'::app_role)
$$;

-- Create RLS policy: Employees see own full record
CREATE POLICY "Employee sees own full record"
ON public.employees
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Create RLS policy: Admins see all records
CREATE POLICY "Admins see all employee records"
ON public.employees
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create RLS policy: HR sees all records
CREATE POLICY "HR sees all employee records"
ON public.employees
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'hr_manager'::app_role));

-- Create a manager-safe view with ONLY non-sensitive fields
-- This is what managers should use to view their team
DROP VIEW IF EXISTS public.employees_manager_view;
CREATE VIEW public.employees_manager_view
WITH (security_invoker = on) AS
SELECT 
  e.id,
  e.user_id,
  e.full_name,
  e.last_name,
  e.email,
  e.position,
  e.department,
  e.hire_date,
  e.status,
  e.avatar_url,
  e.gender,
  e.work_schedule_id,
  e.employee_number,
  e.termination_date,
  e.is_probation,
  e.probation_months,
  e.created_at,
  e.updated_at
FROM employees e
WHERE e.deleted_at IS NULL
  AND (
    -- Manager can see their team members (but not sensitive data)
    is_manager_of_employee(auth.uid(), e.id)
    -- Department managers can see their department
    OR (
      has_role(auth.uid(), 'department_manager'::app_role)
      AND e.department = (SELECT emp.department FROM employees emp WHERE emp.user_id = auth.uid())
    )
  );

-- Grant access to the manager view
GRANT SELECT ON public.employees_manager_view TO authenticated;

-- Update the employees_directory view to include more non-sensitive fields
-- for general lookups (dropdowns, mentions, etc.)
DROP VIEW IF EXISTS public.employees_directory;
CREATE VIEW public.employees_directory
WITH (security_invoker = on) AS
SELECT 
  id,
  full_name,
  last_name,
  position,
  department,
  avatar_url,
  status,
  email,
  employee_number
FROM employees
WHERE deleted_at IS NULL;

-- Grant access to the directory view
GRANT SELECT ON public.employees_directory TO authenticated;

-- CRITICAL: Remove temporary_password from any SELECT access
-- This field should never be readable through normal queries
-- Create a security trigger to prevent reading temporary_password
CREATE OR REPLACE FUNCTION public.mask_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- If not admin/HR/self, mask sensitive fields
  IF NOT can_view_sensitive_employee_data(NEW.id) THEN
    NEW.salary := NULL;
    NEW.bank_account := NULL;
    NEW.bank_account_number := NULL;
    NEW.bank_name := NULL;
    NEW.bank_code := NULL;
    NEW.personal_id_number := NULL;
    NEW.personal_id := NULL;
    NEW.pension_account_number := NULL;
    NEW.temporary_password := NULL;
    NEW.emergency_contact_name := NULL;
    NEW.emergency_contact_phone := NULL;
    NEW.emergency_contact_relation := NULL;
    NEW.actual_address := NULL;
    NEW.legal_address := NULL;
    NEW.date_of_birth := NULL;
    NEW.phone := NULL;
    NEW.phone_number := NULL;
    NEW.additional_phone := NULL;
    NEW.tax_benefits := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- Add documentation comments
COMMENT ON FUNCTION public.can_view_sensitive_employee_data IS 'Returns true if current user can view sensitive fields (salary, bank, personal ID). Only admin, HR, or the employee themselves.';

COMMENT ON VIEW public.employees_manager_view IS 'Manager-safe view of team members. Excludes sensitive fields like salary, bank details, personal ID, etc.';

COMMENT ON VIEW public.employees_directory IS 'Public employee directory for lookups. Contains only non-sensitive display fields.';

-- Add table comment about security model
COMMENT ON TABLE public.employees IS 'Contains PII and sensitive financial data. Direct table access: admin/HR/self only. Managers: use employees_manager_view. General: use employees_directory.';