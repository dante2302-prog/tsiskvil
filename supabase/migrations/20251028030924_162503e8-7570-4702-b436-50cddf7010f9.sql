-- Fix employees INSERT policy to allow admin and HR managers to add employees
DROP POLICY IF EXISTS "Employees can add new employees" ON employees;

CREATE POLICY "Admins and HR can insert employees"
ON employees
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);