
CREATE OR REPLACE FUNCTION public.notify_esim_request()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
DECLARE
  employee_name TEXT;
  trip_dest TEXT;
  approver_user_id UUID;
BEGIN
  SELECT full_name INTO employee_name FROM employees WHERE id = NEW.employee_id;
  SELECT destination INTO trip_dest FROM business_trip_requests WHERE id = NEW.trip_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO notifications (title, message, type, target_audience, created_by, user_id)
    SELECT
      'ახალი eSIM მოთხოვნა',
      employee_name || '-მა მოითხოვა eSIM პაკეტი მივლინებისთვის: ' || trip_dest,
      'general', 'specific', NEW.user_id, ur.user_id
    FROM user_roles ur WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    -- Get the user_id of the approver (approved_by is employee id)
    SELECT user_id INTO approver_user_id FROM employees WHERE id = NEW.approved_by;
    
    INSERT INTO notifications (title, message, type, target_audience, user_id, created_by)
    VALUES (
      CASE WHEN NEW.status = 'approved' THEN 'eSIM მოთხოვნა დამტკიცდა' ELSE 'eSIM მოთხოვნა უარყოფილია' END,
      'თქვენი eSIM მოთხოვნა (' || trip_dest || ') ' ||
        CASE WHEN NEW.status = 'approved' THEN 'დამტკიცდა. გთხოვთ შეიძინოთ Global Cell-ის ვებსაიტზე.' 
        ELSE 'უარყოფილია' || COALESCE('. მიზეზი: ' || NEW.rejection_reason, '') END,
      'general', 'specific', NEW.user_id, approver_user_id
    );
  END IF;

  RETURN NEW;
END;
$$;
