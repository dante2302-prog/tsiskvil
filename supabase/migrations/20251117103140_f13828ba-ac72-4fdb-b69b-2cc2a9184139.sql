-- Add manager approval fields to business_trip_requests
ALTER TABLE public.business_trip_requests
  ADD COLUMN IF NOT EXISTS manager_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS manager_approved_by UUID REFERENCES public.employees(id),
  ADD COLUMN IF NOT EXISTS hr_approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hr_approved_by UUID REFERENCES public.employees(id),
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Update status enum to include more granular statuses
COMMENT ON COLUMN public.business_trip_requests.status IS 'pending_manager, pending_hr, approved, rejected';

-- Create notification function for manager approval
CREATE OR REPLACE FUNCTION public.notify_business_trip_manager_approval()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  employee_name TEXT;
  employee_user_id UUID;
  manager_user_id UUID;
BEGIN
  -- Get employee info
  SELECT full_name, user_id INTO employee_name, employee_user_id
  FROM public.employees
  WHERE id = NEW.employee_id;

  -- Get manager user_id
  SELECT user_id INTO manager_user_id
  FROM public.employees
  WHERE id = NEW.manager_id;

  -- On new request, notify manager
  IF TG_OP = 'INSERT' THEN
    IF manager_user_id IS NOT NULL THEN
      INSERT INTO public.notifications (
        title,
        message,
        type,
        target_audience,
        created_by,
        user_id
      ) VALUES (
        'ახალი მივლინების მოთხოვნა',
        employee_name || ' გააკეთა მივლინების მოთხოვნა: ' || NEW.destination || ' (' || NEW.start_date || ' - ' || NEW.end_date || ')',
        'general',
        'specific',
        NEW.user_id,
        manager_user_id
      );
    END IF;
  END IF;

  -- When manager approves, notify HR
  IF TG_OP = 'UPDATE' AND OLD.status = 'pending_manager' AND NEW.status = 'pending_hr' THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      created_by,
      user_id
    )
    SELECT 
      'მივლინების დამტკიცება საჭიროა',
      employee_name || '-ის მივლინება დამტკიცდა მენეჯერის მიერ და მოელის თქვენს დამტკიცებას',
      'general',
      'specific',
      NEW.manager_approved_by::TEXT::UUID,
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  -- When HR approves or rejects, notify employee
  IF TG_OP = 'UPDATE' AND OLD.status IN ('pending_manager', 'pending_hr') AND NEW.status IN ('approved', 'rejected') THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id,
      created_by
    ) VALUES (
      CASE 
        WHEN NEW.status = 'approved' THEN 'მივლინება დამტკიცდა'
        ELSE 'მივლინება უარყოფილია'
      END,
      'თქვენი მივლინების მოთხოვნა (' || NEW.destination || ') ' ||
      CASE 
        WHEN NEW.status = 'approved' THEN 'დამტკიცდა'
        ELSE 'უარყოფილია' || COALESCE('. მიზეზი: ' || NEW.rejection_reason, '')
      END,
      'general',
      'specific',
      employee_user_id,
      COALESCE(NEW.hr_approved_by, NEW.manager_approved_by)
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Drop old trigger if exists
DROP TRIGGER IF EXISTS notify_business_trip_request_trigger ON public.business_trip_requests;

-- Create new trigger
CREATE TRIGGER notify_business_trip_manager_approval_trigger
  AFTER INSERT OR UPDATE ON public.business_trip_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_business_trip_manager_approval();