-- Remove restrictive ALL/DELETE policies that block non-admins
DROP POLICY IF EXISTS "Admins and HR can manage all leave requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Admins and HR can delete leave requests" ON public.leave_requests;

-- Recreate SELECT policy to allow: own requests, admins/HR all, managers see their employees
DROP POLICY IF EXISTS "Select leave requests policy" ON public.leave_requests;
CREATE POLICY "Select leave requests policy"
ON public.leave_requests
FOR SELECT
USING (
  user_id = auth.uid()
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR public.is_manager_of_employee(auth.uid(), employee_id)
);

-- Keep INSERT simple for everyone authenticated
DROP POLICY IF EXISTS "Insert leave requests policy" ON public.leave_requests;
CREATE POLICY "Insert leave requests policy"
ON public.leave_requests
FOR INSERT
WITH CHECK (
  user_id = auth.uid()
);

-- Update policy: admins/HR + managers of the employee can update
DROP POLICY IF EXISTS "Update leave requests policy" ON public.leave_requests;
CREATE POLICY "Update leave requests policy"
ON public.leave_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR public.is_manager_of_employee(auth.uid(), employee_id)
);