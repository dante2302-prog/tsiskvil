-- Fix tasks RLS policy to avoid referencing non-existent employees.department_id
DROP POLICY IF EXISTS "Employees can view their tasks" ON public.tasks;

CREATE POLICY "Employees can view their tasks"
ON public.tasks
FOR SELECT
TO authenticated
USING (
  assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);