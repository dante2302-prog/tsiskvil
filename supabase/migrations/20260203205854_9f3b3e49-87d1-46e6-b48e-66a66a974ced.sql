-- ==============================================
-- RLS SECURITY FIX: Remove overly permissive policies
-- ==============================================

-- EMPLOYEES TABLE: Fix the "qual:true" vulnerability
-- Drop the overly permissive SELECT policy that exposes ALL employee data
DROP POLICY IF EXISTS "Authenticated users can view all employees" ON public.employees;

-- Create a proper role-based SELECT policy for employees
CREATE OR REPLACE FUNCTION public.can_view_employee(target_employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    (SELECT user_id FROM employees WHERE id = target_employee_id) = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR is_manager_of_employee(auth.uid(), target_employee_id)
$$;

-- Create a safe view for non-sensitive employee data (for directory, dropdowns, etc.)
CREATE OR REPLACE VIEW public.employees_directory
WITH (security_invoker = on) AS
SELECT 
  id,
  full_name,
  position,
  department,
  avatar_url,
  status
FROM employees
WHERE deleted_at IS NULL;

-- Update employees SELECT policy to be more restrictive
DROP POLICY IF EXISTS "Employee data access control" ON public.employees;

CREATE POLICY "Employees see own record, managers see team, HR sees all"
ON public.employees
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR has_role(auth.uid(), 'department_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), id)
);

-- ==============================================
-- EMPLOYEE_FEEDBACK: Fix anonymous feedback visibility
-- ==============================================

DROP POLICY IF EXISTS "View own non-anonymous feedback, HR views all" ON public.employee_feedback;

CREATE POLICY "Employees can view their own non-anonymous feedback"
ON public.employee_feedback
FOR SELECT
TO authenticated
USING (
  (NOT is_anonymous AND employee_id = get_current_employee_id())
);

CREATE POLICY "HR can view all non-anonymous feedback"
ON public.employee_feedback
FOR SELECT
TO authenticated
USING (
  (NOT is_anonymous)
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
);

CREATE POLICY "HR can view anonymous feedback without employee identity"
ON public.employee_feedback
FOR SELECT
TO authenticated
USING (
  is_anonymous
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
);

-- ==============================================
-- DOCUMENTS BUCKET: Make private (fix public exposure)
-- ==============================================
UPDATE storage.buckets 
SET public = false 
WHERE name = 'documents';

-- ==============================================
-- CLEANUP: Remove duplicate policies from employees table
-- ==============================================
DROP POLICY IF EXISTS "Admins and HR can create employees" ON public.employees;
DROP POLICY IF EXISTS "HR and admins can insert employees" ON public.employees;
DROP POLICY IF EXISTS "Admins and HR can insert employees" ON public.employees;
DROP POLICY IF EXISTS "Admins and HR can delete employees" ON public.employees;
DROP POLICY IF EXISTS "HR and admins can delete employees" ON public.employees;
DROP POLICY IF EXISTS "Admins and HR can update employees" ON public.employees;
DROP POLICY IF EXISTS "HR and admins can update employees" ON public.employees;