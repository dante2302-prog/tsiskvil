-- Allow employees to update their own attendance records
CREATE POLICY "Employees can update their own attendance"
ON attendance
FOR UPDATE
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
)
WITH CHECK (
  employee_id IN (
    SELECT id FROM employees 
    WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);