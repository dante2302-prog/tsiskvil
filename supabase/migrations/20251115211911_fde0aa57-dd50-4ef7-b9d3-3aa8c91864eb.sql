-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own overtime requests" ON public.overtime_requests;
DROP POLICY IF EXISTS "Users can create their own overtime requests" ON public.overtime_requests;
DROP POLICY IF EXISTS "Managers can update overtime requests" ON public.overtime_requests;

-- Recreate policies
CREATE POLICY "Users can view their own overtime requests"
ON public.overtime_requests
FOR SELECT
USING (
  user_id = auth.uid() 
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), employee_id)
);

CREATE POLICY "Users can create their own overtime requests"
ON public.overtime_requests
FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Managers can update overtime requests"
ON public.overtime_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), employee_id)
);