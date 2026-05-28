-- Drop existing policies
DROP POLICY IF EXISTS "admins_hr_manage_tasks" ON tasks;
DROP POLICY IF EXISTS "employees_view_tasks" ON tasks;
DROP POLICY IF EXISTS "employees_update_task_status" ON tasks;

-- Recreate policies without has_role function dependency
-- Admin and HR can see and manage all tasks
CREATE POLICY "admins_hr_manage_tasks"
ON tasks
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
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
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
);

-- Employees can update status and completion of tasks assigned to them
CREATE POLICY "employees_update_task_status"
ON tasks
FOR UPDATE
USING (
  assigned_to IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
  OR
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
)
WITH CHECK (
  assigned_to IN (
    SELECT id FROM employees WHERE user_id = auth.uid()
  )
  OR
  EXISTS (
    SELECT 1 FROM user_roles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'hr_manager')
  )
);