CREATE OR REPLACE FUNCTION public.notify_new_task()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _assignee_user_id UUID;
  _assigner_user_id UUID;
BEGIN
  SELECT user_id INTO _assignee_user_id 
  FROM employees 
  WHERE id = NEW.assigned_to 
  LIMIT 1;

  SELECT user_id INTO _assigner_user_id 
  FROM employees 
  WHERE id = NEW.assigned_by 
  LIMIT 1;

  IF _assignee_user_id IS NOT NULL THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id,
      created_by
    ) VALUES (
      'ახალი დავალება',
      'თქვენ გაქვთ ახალი დავალება: ' || NEW.title,
      'general',
      'specific',
      _assignee_user_id,
      _assigner_user_id
    );
  END IF;

  RETURN NEW;
END;
$$;