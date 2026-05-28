-- Drop existing employee SELECT policies
DROP POLICY IF EXISTS "Employees can view their own data" ON public.employees;
DROP POLICY IF EXISTS "Users can view own employee record" ON public.employees;
DROP POLICY IF EXISTS "HR and admins can view all employees" ON public.employees;
DROP POLICY IF EXISTS "Managers can view subordinates" ON public.employees;

-- Create new policy: All authenticated users can view all employees (basic info)
-- Sensitive data is already protected via encryption system
CREATE POLICY "Authenticated users can view all employees"
ON public.employees
FOR SELECT
TO authenticated
USING (true);

-- Keep existing policies for INSERT, UPDATE, DELETE (admin/HR only)
-- These should already exist, but let's ensure they're correct
DROP POLICY IF EXISTS "HR and admins can insert employees" ON public.employees;
DROP POLICY IF EXISTS "HR and admins can update employees" ON public.employees;
DROP POLICY IF EXISTS "HR and admins can delete employees" ON public.employees;

CREATE POLICY "HR and admins can insert employees"
ON public.employees
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "HR and admins can update employees"
ON public.employees
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'hr_manager')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "HR and admins can delete employees"
ON public.employees
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'hr_manager')
);