-- Drop existing SELECT policies that are too restrictive
DROP POLICY IF EXISTS "Employees can view their own leave requests" ON public.leave_requests;

-- Create new SELECT policy: everyone can view their own requests, managers/HR/admin can view all
CREATE POLICY "Users can view leave requests based on role"
ON public.leave_requests
FOR SELECT
USING (
  -- User can see their own requests
  (employee_id IN (
    SELECT id FROM employees WHERE email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
  ))
  OR
  -- Managers can see requests assigned to them
  (manager_id IN (
    SELECT id FROM employees WHERE email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
  ))
  OR
  -- Admins and HR can see all
  has_role(auth.uid(), 'admin'::app_role)
  OR
  has_role(auth.uid(), 'hr_manager'::app_role)
  OR
  has_role(auth.uid(), 'department_manager'::app_role)
);

-- Simplify INSERT policy - remove duplicate
DROP POLICY IF EXISTS "Anyone authenticated can create leave requests" ON public.leave_requests;

-- Keep only the employee-specific INSERT policy
DROP POLICY IF EXISTS "Employees can create their own leave requests" ON public.leave_requests;

CREATE POLICY "Authenticated users can create leave requests"
ON public.leave_requests
FOR INSERT
WITH CHECK (
  auth.uid() = user_id
  AND
  employee_id IN (
    SELECT id FROM employees WHERE email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
  )
);