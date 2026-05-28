-- Add RLS policy for employees to create their own attendance records
CREATE POLICY "Employees can create their own attendance"
ON public.attendance
FOR INSERT
WITH CHECK (employee_id IN (
  SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
));