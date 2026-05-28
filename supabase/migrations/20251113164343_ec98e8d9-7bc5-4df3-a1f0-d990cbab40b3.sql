-- Create edge function trigger for document reminders
CREATE OR REPLACE FUNCTION public.check_unsigned_documents()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  signature_record RECORD;
  employee_name TEXT;
  document_title TEXT;
  days_pending INTEGER;
BEGIN
  -- Find unsigned documents older than 3 days
  FOR signature_record IN 
    SELECT 
      ds.id,
      ds.employee_id,
      ds.document_id,
      ds.created_at,
      e.full_name,
      e.phone,
      e.email,
      d.title
    FROM document_signatures ds
    JOIN employees e ON e.id = ds.employee_id
    JOIN documents d ON d.id = ds.document_id
    WHERE ds.is_acknowledged = false
      AND ds.signed_at IS NULL
      AND ds.created_at < NOW() - INTERVAL '3 days'
  LOOP
    days_pending := EXTRACT(DAY FROM (NOW() - signature_record.created_at));
    
    -- Create notification
    INSERT INTO notifications (
      title,
      message,
      type,
      target_audience,
      user_id
    )
    SELECT
      'დაუდასტურებელი დოკუმენტი',
      'თქვენ გაქვთ დაუდასტურებელი დოკუმენტი: ' || signature_record.title || ' (' || days_pending || ' დღე)',
      'general',
      'specific',
      e.user_id
    FROM employees e
    WHERE e.id = signature_record.employee_id;
    
    -- Send SMS if phone exists
    IF signature_record.phone IS NOT NULL AND signature_record.phone != '' THEN
      PERFORM net.http_post(
        url := current_setting('app.settings.supabase_url') || '/functions/v1/send-sms',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key')
        ),
        body := jsonb_build_object(
          'to', signature_record.phone,
          'message', 'შემახსენებელი: თქვენ გაქვთ დაუდასტურებელი დოკუმენტი - ' || signature_record.title || '. გთხოვთ შეხვიდეთ სისტემაში.'
        )
      );
    END IF;
  END LOOP;
END;
$$;