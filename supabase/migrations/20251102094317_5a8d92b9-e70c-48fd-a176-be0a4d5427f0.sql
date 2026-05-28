-- Enable RLS on tasks table
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- Allow admins and HR managers to manage all tasks
CREATE POLICY "Admins and HR can manage tasks"
ON public.tasks
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Allow employees to view tasks assigned to them or created by them
CREATE POLICY "Employees can view their tasks"
ON public.tasks
FOR SELECT
TO authenticated
USING (
  assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR department_id IN (SELECT department_id FROM employees WHERE user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);