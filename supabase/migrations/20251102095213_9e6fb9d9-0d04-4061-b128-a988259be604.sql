-- Create security definer function to check task ownership
CREATE OR REPLACE FUNCTION public.can_view_task(_user_id uuid, _task tasks)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _employee_id uuid;
BEGIN
  -- Get employee id for current user
  SELECT id INTO _employee_id FROM employees WHERE user_id = _user_id LIMIT 1;
  
  -- Check if user can view this task
  RETURN (
    _task.assigned_to = _employee_id
    OR _task.assigned_by = _employee_id
    OR has_role(_user_id, 'admin'::app_role)
    OR has_role(_user_id, 'hr_manager'::app_role)
  );
END;
$$;

-- Update SELECT policy to use the function
DROP POLICY IF EXISTS "Employees can view their tasks" ON public.tasks;

CREATE POLICY "Employees can view their tasks"
ON public.tasks
FOR SELECT
TO authenticated
USING (can_view_task(auth.uid(), tasks));