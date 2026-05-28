-- Create SMS notification settings table
CREATE TABLE IF NOT EXISTS public.sms_notification_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_type TEXT NOT NULL UNIQUE,
  sms_enabled BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.sms_notification_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can view settings
CREATE POLICY "Everyone can view SMS notification settings"
ON public.sms_notification_settings
FOR SELECT
TO authenticated
USING (true);

-- Policy: Only admins can update settings
CREATE POLICY "Only admins can update SMS notification settings"
ON public.sms_notification_settings
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
);

-- Policy: Only admins can insert settings
CREATE POLICY "Only admins can insert SMS notification settings"
ON public.sms_notification_settings
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
);

-- Insert default notification types
INSERT INTO public.sms_notification_settings (notification_type, sms_enabled, description) VALUES
('leave_request_approved', false, 'შვებულების მოთხოვნა დამტკიცდა'),
('leave_request_rejected', false, 'შვებულების მოთხოვნა უარყოფილია'),
('payroll_processed', false, 'ხელფასი დამუშავდა'),
('task_assigned', false, 'ახალი დავალება მიენიჭა'),
('emergency_alert', true, 'გადაუდებელი შეტყობინება'),
('contract_expiring', false, 'ხელშეკრულება იწურება'),
('budget_overspending', false, 'ბიუჯეტის გადაჭარბება'),
('expense_approved', false, 'ხარჯი დამტკიცდა'),
('expense_rejected', false, 'ხარჯი უარყოფილია')
ON CONFLICT (notification_type) DO NOTHING;

-- Create function to send SMS for notifications
CREATE OR REPLACE FUNCTION public.send_sms_for_notification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sms_setting RECORD;
  employee_phone TEXT;
  employee_email TEXT;
BEGIN
  -- Check if SMS is enabled for this notification type
  SELECT * INTO sms_setting
  FROM sms_notification_settings
  WHERE notification_type = NEW.type AND sms_enabled = true;

  -- If SMS is not enabled for this type, exit
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- Get employee phone number
  SELECT e.phone, e.email INTO employee_phone, employee_email
  FROM employees e
  WHERE e.user_id = NEW.user_id
  LIMIT 1;

  -- If phone number exists and is not empty, send SMS via edge function
  IF employee_phone IS NOT NULL AND employee_phone != '' THEN
    -- Call the send-sms edge function
    PERFORM
      net.http_post(
        url := current_setting('app.settings.supabase_url') || '/functions/v1/send-sms',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key')
        ),
        body := jsonb_build_object(
          'to', employee_phone,
          'message', NEW.title || ': ' || NEW.message
        )
      );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger to automatically send SMS for new notifications
CREATE TRIGGER on_notification_send_sms
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.send_sms_for_notification();

-- Add type column to notifications if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'notifications' 
    AND column_name = 'type'
  ) THEN
    ALTER TABLE public.notifications ADD COLUMN type TEXT DEFAULT 'general';
  END IF;
END $$;