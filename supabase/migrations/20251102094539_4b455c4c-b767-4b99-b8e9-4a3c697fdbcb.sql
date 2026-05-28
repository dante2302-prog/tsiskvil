-- Update tasks SELECT policy to avoid subqueries hitting employees RLS/auth.users
DROP POLICY IF EXISTS "Employees can view their tasks" ON public.tasks;

CREATE POLICY "Employees can view their tasks"
ON public.tasks
FOR SELECT
TO authenticated
USING (
  assigned_to = get_current_employee_id()
  OR assigned_by = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);