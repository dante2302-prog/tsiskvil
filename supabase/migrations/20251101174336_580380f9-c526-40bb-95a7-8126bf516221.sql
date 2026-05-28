-- Drop the old overly permissive policy
DROP POLICY IF EXISTS "Anyone can view attendance" ON attendance;

-- Create new policy for employees to view only their own attendance
CREATE POLICY "Employees can view their own attendance"
ON attendance
FOR SELECT
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), employee_id)
);