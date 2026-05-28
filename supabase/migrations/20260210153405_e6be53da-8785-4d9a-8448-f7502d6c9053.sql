-- Drop problematic SELECT policies that reference auth.users directly
DROP POLICY IF EXISTS "Employees can view tasks assigned to them" ON public.tasks;
DROP POLICY IF EXISTS "Employees can view their tasks" ON public.tasks;
DROP POLICY IF EXISTS "Users can view tasks assigned to them" ON public.tasks;
DROP POLICY IF EXISTS "employees_view_tasks" ON public.tasks;

-- Create single clean SELECT policy
CREATE POLICY "tasks_select_policy" ON public.tasks
FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  has_role(auth.uid(), 'department_manager'::app_role) OR
  assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid()) OR
  assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
);

-- Also clean up duplicate ALL policies
DROP POLICY IF EXISTS "Admins and HR can manage all tasks" ON public.tasks;
DROP POLICY IF EXISTS "admins_hr_manage_tasks" ON public.tasks;

-- Clean up duplicate UPDATE policies  
DROP POLICY IF EXISTS "Users can update their tasks" ON public.tasks;
DROP POLICY IF EXISTS "employees_update_task_status" ON public.tasks;

-- Create single UPDATE policy
CREATE POLICY "tasks_update_policy" ON public.tasks
FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  has_role(auth.uid(), 'department_manager'::app_role) OR
  assigned_to IN (SELECT id FROM employees WHERE user_id = auth.uid()) OR
  assigned_by IN (SELECT id FROM employees WHERE user_id = auth.uid())
);

-- Create DELETE policy
CREATE POLICY "tasks_delete_policy" ON public.tasks
FOR DELETE TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR
  has_role(auth.uid(), 'hr_manager'::app_role)
);