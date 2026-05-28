-- Clean up duplicate/overlapping SELECT policies on employees table
DROP POLICY IF EXISTS "Employees can view own data and managers their team" ON public.employees;
DROP POLICY IF EXISTS "Employees can view their own record" ON public.employees;
DROP POLICY IF EXISTS "Secure employee data access" ON public.employees;

-- Create a single, clear SELECT policy
CREATE POLICY "Employee data access control" ON public.employees
FOR SELECT
TO authenticated
USING (
  -- Employees can view their own record
  user_id = auth.uid()
  -- Admins and HR managers can view all employees
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  -- Department managers can view their team members
  OR is_manager_of_employee(auth.uid(), id)
);