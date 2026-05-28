-- Fix RLS policy for employees table to allow signup
-- Drop existing restrictive policy
DROP POLICY IF EXISTS "Admins and HR can manage employees" ON public.employees;

-- Create new policies that allow signup
CREATE POLICY "Anyone can create employee during signup"
ON public.employees
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Admins and HR can manage all employees"
ON public.employees
FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Employees can view their own record"
ON public.employees
FOR SELECT
USING (
  user_id = auth.uid() OR
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Employees can update their own basic info"
ON public.employees
FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());