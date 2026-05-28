-- Allow admins and HR managers to delete employees
CREATE POLICY "Admins and HR can delete employees"
ON employees
FOR DELETE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);