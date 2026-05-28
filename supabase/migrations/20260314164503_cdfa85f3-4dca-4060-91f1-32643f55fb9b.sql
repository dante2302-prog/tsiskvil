
CREATE OR REPLACE FUNCTION public.notify_document_signature_sms()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  employee_phone TEXT;
  employee_email TEXT;
  document_title TEXT;
  v_sms_enabled BOOLEAN;
BEGIN
  -- Check if SMS notifications are enabled for document signatures
  SELECT sns.sms_enabled INTO v_sms_enabled
  FROM sms_notification_settings sns
  WHERE sns.notification_type = 'document_signature'
  LIMIT 1;

  -- If SMS setting doesn't exist or is disabled, exit
  IF NOT FOUND OR v_sms_enabled = FALSE THEN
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
$function$;
