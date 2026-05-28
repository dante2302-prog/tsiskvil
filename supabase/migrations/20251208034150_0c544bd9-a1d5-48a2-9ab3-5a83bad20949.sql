-- Drop existing policies on employees table
DROP POLICY IF EXISTS "Anyone can view employees" ON public.employees;
DROP POLICY IF EXISTS "Users can view employees" ON public.employees;
DROP POLICY IF EXISTS "Employees can view their own data" ON public.employees;
DROP POLICY IF EXISTS "Admins can manage employees" ON public.employees;
DROP POLICY IF EXISTS "HR managers can manage employees" ON public.employees;
DROP POLICY IF EXISTS "Managers can view their team" ON public.employees;

-- Create new restrictive SELECT policy
CREATE POLICY "Employees can view own data and managers their team"
ON public.employees
FOR SELECT
TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  OR public.is_manager_of_employee(auth.uid(), id)
);