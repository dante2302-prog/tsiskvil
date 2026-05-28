-- Enable RLS on tasks table
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

-- Drop all existing policies
DROP POLICY IF EXISTS "Admins and HR can manage tasks" ON tasks;
DROP POLICY IF EXISTS "Employees can view their assigned tasks" ON tasks;
DROP POLICY IF EXISTS "Employees can update their task status" ON tasks;
DROP POLICY IF EXISTS "Managers can manage all tasks" ON tasks;
DROP POLICY IF EXISTS "Employees can view their own tasks" ON tasks;
DROP POLICY IF EXISTS "Employees can update their assigned tasks" ON tasks;

-- Recreate policies with correct permissions
-- Admin and HR can see and manage all tasks
CREATE POLICY "admins_hr_manage_tasks"
ON tasks
FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Employees can see tasks assigned to them or created by them
CREATE POLICY "employees_view_tasks"
ON tasks
FOR SELECT
USING (
  assigned_to IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
  OR
  assigned_by IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
  OR
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Employees can update status and completion of tasks assigned to them
CREATE POLICY "employees_update_task_status"
ON tasks
FOR UPDATE
USING (
  assigned_to IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
)
WITH CHECK (
  assigned_to IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
);