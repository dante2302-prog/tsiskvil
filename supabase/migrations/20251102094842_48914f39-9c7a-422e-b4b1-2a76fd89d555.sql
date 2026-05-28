-- Replace SELECT policy to avoid auth.users access and add INSERT/UPDATE policies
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

-- Allow users to create tasks they author
CREATE POLICY "Users can create their tasks"
ON public.tasks
FOR INSERT
TO authenticated
WITH CHECK (
  assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Allow users to update their tasks (status changes etc.)
CREATE POLICY "Users can update their tasks"
ON public.tasks
FOR UPDATE
TO authenticated
USING (
  assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
)
WITH CHECK (
  assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);