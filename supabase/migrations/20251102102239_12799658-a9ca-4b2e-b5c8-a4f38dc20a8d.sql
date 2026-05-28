-- Add is_read column to notifications table
ALTER TABLE public.notifications 
ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id);

-- Create function to auto-create notifications for new tasks
CREATE OR REPLACE FUNCTION public.notify_new_task()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _employee_email TEXT;
BEGIN
  -- Get employee email
  SELECT email INTO _employee_email 
  FROM employees 
  WHERE id = NEW.assigned_to 
  LIMIT 1;

  -- Create notification for the assigned employee
  IF _employee_email IS NOT NULL THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id,
      created_by
    ) VALUES (
      'ახალი დავალება',
      'თქვენ მიენიჭათ ახალი დავალება: ' || NEW.title,
      'general',
      'specific',
      (SELECT id FROM auth.users WHERE email = _employee_email LIMIT 1),
      NEW.assigned_by
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create function to auto-create notifications for leave requests
CREATE OR REPLACE FUNCTION public.notify_leave_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Notify admins and HR managers about new leave request
  INSERT INTO public.notifications (
    title,
    message,
    type,
    target_audience,
    created_by,
    user_id
  )
  SELECT 
    'ახალი შვებულების მოთხოვნა',
    'თანამშრომელმა გააკეთა შვებულების მოთხოვნა',
    'general',
    'specific',
    NEW.user_id,
    ur.user_id
  FROM user_roles ur
  WHERE ur.role IN ('admin', 'hr_manager');

  RETURN NEW;
END;
$$;

-- Create function to auto-create notifications for vehicle requests
CREATE OR REPLACE FUNCTION public.notify_vehicle_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Notify admins and HR managers about new vehicle request
  INSERT INTO public.notifications (
    title,
    message,
    type,
    target_audience,
    created_by,
    user_id
  )
  SELECT 
    'ახალი ავტომობილის მოთხოვნა',
    'თანამშრომელმა გააკეთა ავტომობილის მოთხოვნა',
    'general',
    'specific',
    NEW.user_id,
    ur.user_id
  FROM user_roles ur
  WHERE ur.role IN ('admin', 'hr_manager');

  RETURN NEW;
END;
$$;

-- Create function to auto-create notifications for business trip requests
CREATE OR REPLACE FUNCTION public.notify_business_trip_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Notify admins and HR managers about new business trip request
  INSERT INTO public.notifications (
    title,
    message,
    type,
    target_audience,
    created_by,
    user_id
  )
  SELECT 
    'ახალი მივლინების მოთხოვნა',
    'თანამშრომელმა გააკეთა მივლინების მოთხოვნა',
    'general',
    'specific',
    NEW.user_id,
    ur.user_id
  FROM user_roles ur
  WHERE ur.role IN ('admin', 'hr_manager');

  RETURN NEW;
END;
$$;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trigger_notify_new_task ON public.tasks;
DROP TRIGGER IF EXISTS trigger_notify_leave_request ON public.leave_requests;
DROP TRIGGER IF EXISTS trigger_notify_vehicle_request ON public.vehicle_requests;
DROP TRIGGER IF EXISTS trigger_notify_business_trip_request ON public.business_trip_requests;

-- Create triggers
CREATE TRIGGER trigger_notify_new_task
AFTER INSERT ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.notify_new_task();

CREATE TRIGGER trigger_notify_leave_request
AFTER INSERT ON public.leave_requests
FOR EACH ROW
EXECUTE FUNCTION public.notify_leave_request();

CREATE TRIGGER trigger_notify_vehicle_request
AFTER INSERT ON public.vehicle_requests
FOR EACH ROW
EXECUTE FUNCTION public.notify_vehicle_request();

CREATE TRIGGER trigger_notify_business_trip_request
AFTER INSERT ON public.business_trip_requests
FOR EACH ROW
EXECUTE FUNCTION public.notify_business_trip_request();

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;