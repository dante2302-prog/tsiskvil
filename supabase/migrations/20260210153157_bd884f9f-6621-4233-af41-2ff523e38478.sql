-- Drop conflicting/duplicate INSERT policy
DROP POLICY IF EXISTS "Users can create their tasks" ON public.tasks;

-- Recreate INSERT policy including department_manager
CREATE POLICY "Users can create their tasks" ON public.tasks
FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  has_role(auth.uid(), 'department_manager'::app_role) OR
  assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
);