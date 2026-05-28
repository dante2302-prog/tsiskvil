-- Add new columns to tasks table for approval workflow
ALTER TABLE public.tasks
ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.employees(id),
ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approval_notes TEXT;

-- Update status check constraint to include new statuses
ALTER TABLE public.tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
ALTER TABLE public.tasks ADD CONSTRAINT tasks_status_check 
  CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'in_progress', 'completed', 'cancelled'));

-- Create function to notify task status change
CREATE OR REPLACE FUNCTION public.notify_task_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _assignee_email TEXT;
  _assigner_email TEXT;
BEGIN
  -- Get assignee email
  SELECT email INTO _assignee_email
  FROM employees
  WHERE id = NEW.assigned_to
  LIMIT 1;

  -- Get assigner email
  SELECT email INTO _assigner_email
  FROM employees
  WHERE id = NEW.assigned_by
  LIMIT 1;

  -- Notify assignee on status change
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    IF NEW.status = 'submitted' AND _assigner_email IS NOT NULL THEN
      -- Notify manager/admin when task is submitted
      INSERT INTO public.notifications (
        title,
        message,
        type,
        target_audience,
        user_id,
        created_by
      )
      SELECT 
        'დავალების დადასტურება',
        'დავალება მოითხოვს დადასტურებას: ' || NEW.title,
        'general',
        'specific',
        ur.user_id,
        (SELECT id FROM auth.users WHERE email = _assignee_email LIMIT 1)
      FROM user_roles ur
      WHERE ur.role IN ('admin', 'hr_manager');
    END IF;

    IF NEW.status = 'approved' AND _assignee_email IS NOT NULL THEN
      -- Notify assignee when task is approved
      INSERT INTO public.notifications (
        title,
        message,
        type,
        target_audience,
        user_id
      ) VALUES (
        'დავალება დამტკიცდა',
        'თქვენი დავალება დამტკიცდა: ' || NEW.title,
        'general',
        'specific',
        (SELECT id FROM auth.users WHERE email = _assignee_email LIMIT 1)
      );
    END IF;

    IF NEW.status = 'rejected' AND _assignee_email IS NOT NULL THEN
      -- Notify assignee when task is rejected
      INSERT INTO public.notifications (
        title,
        message,
        type,
        target_audience,
        user_id
      ) VALUES (
        'დავალება უარყოფილია',
        'თქვენი დავალება უარყოფილია: ' || NEW.title || 
        CASE WHEN NEW.approval_notes IS NOT NULL THEN '. მიზეზი: ' || NEW.approval_notes ELSE '' END,
        'general',
        'specific',
        (SELECT id FROM auth.users WHERE email = _assignee_email LIMIT 1)
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for task status changes
DROP TRIGGER IF EXISTS task_status_change_trigger ON public.tasks;
CREATE TRIGGER task_status_change_trigger
  AFTER UPDATE ON public.tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_task_status_change();

-- Create index on status for better query performance
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON public.tasks(assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_by ON public.tasks(assigned_by);