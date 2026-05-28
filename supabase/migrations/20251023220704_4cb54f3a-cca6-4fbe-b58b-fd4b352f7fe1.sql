-- Function to get department manager for an employee
CREATE OR REPLACE FUNCTION public.get_employee_department_manager(emp_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.manager_id
  FROM employees e
  INNER JOIN departments d ON d.name = e.department
  WHERE e.id = emp_id
  LIMIT 1;
$$;

-- Trigger function to automatically set manager_id when leave request is created
CREATE OR REPLACE FUNCTION public.set_leave_request_manager()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Set manager_id based on employee's department
  NEW.manager_id := public.get_employee_department_manager(NEW.employee_id);
  RETURN NEW;
END;
$$;

-- Create trigger for leave requests
DROP TRIGGER IF EXISTS set_manager_on_leave_request ON leave_requests;
CREATE TRIGGER set_manager_on_leave_request
  BEFORE INSERT ON leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_leave_request_manager();

-- Drop existing policies
DROP POLICY IF EXISTS "Anyone authenticated can view all leave requests" ON leave_requests;
DROP POLICY IF EXISTS "Anyone authenticated can update leave requests" ON leave_requests;

-- Create new RLS policies for department managers
CREATE POLICY "Employees can view their own leave requests"
ON leave_requests
FOR SELECT
TO authenticated
USING (
  employee_id IN (
    SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  OR manager_id IN (
    SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "Employees can create their own leave requests"
ON leave_requests
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND employee_id IN (
    SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);

CREATE POLICY "Department managers can update their department's leave requests"
ON leave_requests
FOR UPDATE
TO authenticated
USING (
  manager_id IN (
    SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  OR has_role(auth.uid(), 'admin')
  OR has_role(auth.uid(), 'hr_manager')
);

-- Update existing leave requests to set manager_id
UPDATE leave_requests
SET manager_id = public.get_employee_department_manager(employee_id)
WHERE manager_id IS NULL;