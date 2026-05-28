-- Function to check if user is a department manager for a specific employee
CREATE OR REPLACE FUNCTION public.is_manager_of_employee(_user_id uuid, _employee_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM departments d
    INNER JOIN employees mgr ON d.manager_id = mgr.id
    INNER JOIN employees emp ON emp.department = d.name
    WHERE mgr.email = (SELECT email FROM auth.users WHERE id = _user_id)
      AND emp.id = _employee_id
  );
$$;

-- Drop existing leave_requests policies
DROP POLICY IF EXISTS "Admins and HR can manage all leave requests" ON leave_requests;
DROP POLICY IF EXISTS "Anyone can view leave requests" ON leave_requests;
DROP POLICY IF EXISTS "Employees can create their own leave requests" ON leave_requests;

-- Create new policies for leave_requests
CREATE POLICY "Admins and HR can manage all leave requests"
ON leave_requests
FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Department managers can view their team requests"
ON leave_requests
FOR SELECT
USING (
  has_role(auth.uid(), 'department_manager'::app_role) AND
  is_manager_of_employee(auth.uid(), employee_id)
);

CREATE POLICY "Department managers can update their team requests"
ON leave_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'department_manager'::app_role) AND
  is_manager_of_employee(auth.uid(), employee_id)
);

CREATE POLICY "Employees can view all leave requests"
ON leave_requests
FOR SELECT
USING (true);

CREATE POLICY "Employees can create their own leave requests"
ON leave_requests
FOR INSERT
WITH CHECK (auth.uid() = user_id);