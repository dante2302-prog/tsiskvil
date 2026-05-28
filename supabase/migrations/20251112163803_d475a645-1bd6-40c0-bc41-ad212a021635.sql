-- Update notify_leave_request function to include employee full name
CREATE OR REPLACE FUNCTION public.notify_leave_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  employee_name TEXT;
BEGIN
  -- Get employee full name
  SELECT full_name INTO employee_name
  FROM public.employees
  WHERE id = NEW.employee_id;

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
    employee_name || ' გააკეთა შვებულების მოთხოვნა',
    'leave',
    'specific',
    NEW.user_id,
    ur.user_id
  FROM user_roles ur
  WHERE ur.role IN ('admin', 'hr_manager');

  RETURN NEW;
END;
$$;