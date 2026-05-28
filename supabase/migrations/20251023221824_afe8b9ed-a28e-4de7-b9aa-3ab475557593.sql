-- Remove the problematic trigger that auto-sets manager_id
DROP TRIGGER IF EXISTS set_manager_on_leave_request ON public.leave_requests;
DROP FUNCTION IF EXISTS public.set_leave_request_manager();

-- Simplify RLS policies for leave_requests
DROP POLICY IF EXISTS "Users can view leave requests based on role" ON public.leave_requests;
DROP POLICY IF EXISTS "Department managers can update their department's leave request" ON public.leave_requests;
DROP POLICY IF EXISTS "Authenticated users can create leave requests" ON public.leave_requests;

-- New simple SELECT policy: Users see their own requests, managers/HR/admin see all
CREATE POLICY "Select leave requests policy"
ON public.leave_requests
FOR SELECT
USING (
  user_id = auth.uid()
  OR
  has_role(auth.uid(), 'admin'::app_role)
  OR
  has_role(auth.uid(), 'hr_manager'::app_role)
  OR
  has_role(auth.uid(), 'department_manager'::app_role)
);

-- Simple INSERT policy: authenticated users can create requests
CREATE POLICY "Insert leave requests policy"
ON public.leave_requests
FOR INSERT
WITH CHECK (
  user_id = auth.uid()
);

-- Simple UPDATE policy: only managers/HR/admin can update
CREATE POLICY "Update leave requests policy"
ON public.leave_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR
  has_role(auth.uid(), 'hr_manager'::app_role)
  OR
  has_role(auth.uid(), 'department_manager'::app_role)
);