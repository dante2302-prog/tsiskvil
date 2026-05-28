-- Create function to notify on budget overspending
CREATE OR REPLACE FUNCTION public.notify_budget_overspending()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  overspend_percentage NUMERIC;
  department_name TEXT;
BEGIN
  -- Calculate overspending percentage
  IF NEW.planned_amount > 0 THEN
    overspend_percentage := ((NEW.actual_amount - NEW.planned_amount) / NEW.planned_amount) * 100;
  ELSE
    overspend_percentage := 0;
  END IF;

  -- Get department name if exists
  SELECT name INTO department_name
  FROM departments
  WHERE id = NEW.department_id;

  -- Notify if overspending exceeds 10%, 25%, or 50%
  IF overspend_percentage >= 10 AND (OLD.actual_amount IS NULL OR 
     ((OLD.actual_amount - OLD.planned_amount) / OLD.planned_amount * 100) < 10) THEN
    
    -- Notify admins and HR managers
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id
    )
    SELECT 
      'ბიუჯეტის გადაჭარბება',
      'ბიუჯეტი "' || NEW.category || '"' || 
      CASE WHEN department_name IS NOT NULL THEN ' (' || department_name || ')' ELSE '' END ||
      ' აღემატება დაგეგმილ თანხას ' || ROUND(overspend_percentage, 1)::TEXT || '%-ით. ' ||
      'დაგეგმილი: ' || NEW.planned_amount::TEXT || ' ₾, ' ||
      'ფაქტობრივი: ' || NEW.actual_amount::TEXT || ' ₾',
      'general',
      'specific',
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');

  ELSIF overspend_percentage >= 25 AND (OLD.actual_amount IS NULL OR 
        ((OLD.actual_amount - OLD.planned_amount) / OLD.planned_amount * 100) < 25) THEN
    
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id
    )
    SELECT 
      '⚠️ მაღალი ბიუჯეტის გადაჭარბება',
      'ბიუჯეტი "' || NEW.category || '"' || 
      CASE WHEN department_name IS NOT NULL THEN ' (' || department_name || ')' ELSE '' END ||
      ' მნიშვნელოვნად აღემატება დაგეგმილ თანხას ' || ROUND(overspend_percentage, 1)::TEXT || '%-ით!',
      'general',
      'specific',
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');

  ELSIF overspend_percentage >= 50 AND (OLD.actual_amount IS NULL OR 
        ((OLD.actual_amount - OLD.planned_amount) / OLD.planned_amount * 100) < 50) THEN
    
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id
    )
    SELECT 
      '🚨 კრიტიკული ბიუჯეტის გადაჭარბება',
      'ბიუჯეტი "' || NEW.category || '"' || 
      CASE WHEN department_name IS NOT NULL THEN ' (' || department_name || ')' ELSE '' END ||
      ' კრიტიკულად აღემატება დაგეგმილ თანხას ' || ROUND(overspend_percentage, 1)::TEXT || '%-ით! ' ||
      'საჭიროა დაუყოვნებლივ ყურადღება.',
      'general',
      'specific',
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for budget overspending notifications
DROP TRIGGER IF EXISTS trigger_notify_budget_overspending ON public.budget_plans;
CREATE TRIGGER trigger_notify_budget_overspending
  AFTER INSERT OR UPDATE OF actual_amount, planned_amount
  ON public.budget_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_budget_overspending();