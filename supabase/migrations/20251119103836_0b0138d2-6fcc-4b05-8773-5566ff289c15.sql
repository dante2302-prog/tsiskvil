-- Add delete policy for employees table for admins and HR managers
DROP POLICY IF EXISTS "Admins and HR can delete employees" ON public.employees;

CREATE POLICY "Admins and HR can delete employees"
ON public.employees
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);