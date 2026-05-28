-- Create overtime_requests table
CREATE TABLE IF NOT EXISTS public.overtime_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL,
  user_id UUID NOT NULL,
  manager_id UUID,
  work_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  hours NUMERIC NOT NULL,
  overtime_type TEXT NOT NULL CHECK (overtime_type IN ('weekday', 'weekend', 'holiday')),
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.overtime_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can create their own overtime requests"
ON public.overtime_requests FOR INSERT
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view their own overtime requests"
ON public.overtime_requests FOR SELECT
USING (
  user_id = auth.uid() 
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), employee_id)
);

CREATE POLICY "Managers can update overtime requests"
ON public.overtime_requests FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
  OR is_manager_of_employee(auth.uid(), employee_id)
);

-- Trigger function for notifications
CREATE OR REPLACE FUNCTION public.notify_overtime_request()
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

  -- Notify admins and HR managers about new overtime request
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      created_by,
      user_id
    )
    SELECT 
      'ახალი ზეგანაკვეთური სამუშაოს მოთხოვნა',
      employee_name || ' გააკეთა ზეგანაკვეთური სამუშაოს მოთხოვნა ' || NEW.work_date || ' თარიღზე',
      'general',
      'specific',
      NEW.user_id,
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  -- Notify employee about approval/rejection
  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id,
      created_by
    ) VALUES (
      CASE 
        WHEN NEW.status = 'approved' THEN 'ზეგანაკვეთური სამუშაო დამტკიცდა'
        ELSE 'ზეგანაკვეთური სამუშაო უარყოფილია'
      END,
      'თქვენი ზეგანაკვეთური სამუშაოს მოთხოვნა (' || NEW.work_date || ', ' || NEW.hours || ' საათი) ' ||
      CASE 
        WHEN NEW.status = 'approved' THEN 'დამტკიცდა'
        ELSE 'უარყოფილია'
      END,
      'general',
      'specific',
      NEW.user_id,
      NEW.approved_by
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS overtime_request_notification ON public.overtime_requests;
CREATE TRIGGER overtime_request_notification
AFTER INSERT OR UPDATE ON public.overtime_requests
FOR EACH ROW
EXECUTE FUNCTION public.notify_overtime_request();

-- Update timestamp trigger
DROP TRIGGER IF EXISTS update_overtime_requests_updated_at ON public.overtime_requests;
CREATE TRIGGER update_overtime_requests_updated_at
BEFORE UPDATE ON public.overtime_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();