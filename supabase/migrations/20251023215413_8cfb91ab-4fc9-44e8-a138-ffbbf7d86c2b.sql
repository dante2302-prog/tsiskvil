-- Drop existing restrictive policies on leave_requests
DROP POLICY IF EXISTS "Employees can view their own leave requests" ON leave_requests;
DROP POLICY IF EXISTS "Employees can create their own leave requests" ON leave_requests;
DROP POLICY IF EXISTS "Managers can view assigned leave requests" ON leave_requests;
DROP POLICY IF EXISTS "Managers can update assigned leave requests" ON leave_requests;

-- Create more open policies
CREATE POLICY "Anyone authenticated can view all leave requests"
ON leave_requests
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Anyone authenticated can create leave requests"
ON leave_requests
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Anyone authenticated can update leave requests"
ON leave_requests
FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "Admins and HR can delete leave requests"
ON leave_requests
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));