-- Add manager_id column to leave_requests table
ALTER TABLE public.leave_requests 
ADD COLUMN manager_id uuid REFERENCES public.employees(id);

-- Update RLS policies for leave_requests
DROP POLICY IF EXISTS "Employees can view all leave requests" ON public.leave_requests;

-- Employees can only view their own leave requests
CREATE POLICY "Employees can view their own leave requests"
ON public.leave_requests
FOR SELECT
USING (auth.uid() = user_id);

-- Managers can view requests assigned to them
CREATE POLICY "Managers can view assigned leave requests"
ON public.leave_requests
FOR SELECT
USING (
  manager_id IN (
    SELECT id FROM employees WHERE email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
  )
);

-- Managers can update requests assigned to them
CREATE POLICY "Managers can update assigned leave requests"
ON public.leave_requests
FOR UPDATE
USING (
  manager_id IN (
    SELECT id FROM employees WHERE email = (
      SELECT email FROM auth.users WHERE id = auth.uid()
    )
  )
);

-- HR and Admins can view all requests (already exists, but ensuring it's there)
DROP POLICY IF EXISTS "Admins and HR can manage all leave requests" ON public.leave_requests;

CREATE POLICY "Admins and HR can manage all leave requests"
ON public.leave_requests
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- Remove old department manager policies as we now use direct manager assignment
DROP POLICY IF EXISTS "Department managers can update their team requests" ON public.leave_requests;
DROP POLICY IF EXISTS "Department managers can view their team requests" ON public.leave_requests;