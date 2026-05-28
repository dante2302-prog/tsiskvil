-- Create trigger to notify employee via SMS when new document signature is requested
CREATE OR REPLACE FUNCTION public.notify_document_signature_sms()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  employee_phone TEXT;
  employee_email TEXT;
  document_title TEXT;
  sms_enabled BOOLEAN;
BEGIN
  -- Check if SMS notifications are enabled for document signatures
  SELECT sms_enabled INTO sms_enabled
  FROM sms_notification_settings
  WHERE notification_type = 'document_signature'
  LIMIT 1;

  -- If SMS setting doesn't exist or is disabled, exit
  IF NOT FOUND OR sms_enabled = FALSE THEN
    RETURN NEW;
  END IF;

  -- Get employee phone and email
  SELECT e.phone, e.email INTO employee_phone, employee_email
  FROM employees e
  WHERE e.id = NEW.employee_id
  LIMIT 1;

  -- Get document title
  SELECT d.title INTO document_title
  FROM documents d
  WHERE d.id = NEW.document_id
  LIMIT 1;

  -- If phone number exists and is not empty, send SMS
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
          'message', 'ახალი დოკუმენტი ხელმოსაწერად: ' || COALESCE(document_title, 'დოკუმენტი') || '. გთხოვთ შეხვიდეთ თქვენს პორტალზე.'
        )
      );
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger for document signature SMS notifications
DROP TRIGGER IF EXISTS trigger_document_signature_sms ON document_signatures;
CREATE TRIGGER trigger_document_signature_sms
  AFTER INSERT ON document_signatures
  FOR EACH ROW
  EXECUTE FUNCTION notify_document_signature_sms();

-- Insert SMS notification setting for document signatures if not exists
INSERT INTO sms_notification_settings (notification_type, sms_enabled, description)
VALUES ('document_signature', true, 'SMS ნოტიფიკაცია ხელმოსაწერი დოკუმენტის შესახებ')
ON CONFLICT (notification_type) DO NOTHING;