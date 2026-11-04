-- Idempotent scheduled notifications: one row per (type/subject/recipient/Tbilisi date).
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS dedupe_key text;
CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_key_uidx ON public.notifications (dedupe_key);
COMMENT ON COLUMN public.notifications.dedupe_key IS 'job:type:subject:recipient:YYYY-MM-DD (Asia/Tbilisi); NULL for ad-hoc notifications.';

CREATE OR REPLACE FUNCTION public.check_unsigned_documents()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r RECORD;
  days_pending integer;
  tb_date text := to_char((now() AT TIME ZONE 'Asia/Tbilisi')::date, 'YYYY-MM-DD');
  inserted_id uuid;
BEGIN
  FOR r IN
    SELECT ds.id, ds.employee_id, ds.created_at, e.user_id, e.phone, d.title
    FROM document_signatures ds
    JOIN employees e ON e.id = ds.employee_id
    JOIN documents d ON d.id = ds.document_id
    WHERE ds.is_acknowledged = false
      AND ds.signed_at IS NULL
      AND ds.created_at < now() - interval '3 days'
  LOOP
    days_pending := EXTRACT(DAY FROM (now() - r.created_at));
    inserted_id := NULL;

    INSERT INTO notifications (title, message, type, target_audience, user_id, dedupe_key)
    VALUES (
      'დაუდასტურებელი დოკუმენტი',
      'თქვენ გაქვთ დაუდასტურებელი დოკუმენტი: ' || r.title || ' (' || days_pending || ' დღე)',
      'general', 'specific', r.user_id,
      'document-reminders:unsigned:' || r.id || ':' || coalesce(r.user_id::text, r.employee_id::text) || ':' || tb_date
    )
    ON CONFLICT (dedupe_key) DO NOTHING
    RETURNING id INTO inserted_id;

    -- SMS only on the first run of the day for this document.
    IF inserted_id IS NOT NULL AND r.phone IS NOT NULL AND r.phone <> '' THEN
      BEGIN
        PERFORM net.http_post(
          url := current_setting('app.settings.supabase_url') || '/functions/v1/send-sms',
          headers := jsonb_build_object('Content-Type', 'application/json',
            'Authorization', 'Bearer ' || current_setting('app.settings.supabase_service_role_key')),
          body := jsonb_build_object('to', r.phone,
            'message', 'შემახსენებელი: თქვენ გაქვთ დაუდასტურებელი დოკუმენტი - ' || r.title || '. გთხოვთ შეხვიდეთ სისტემაში.')
        );
      EXCEPTION WHEN others THEN
        NULL; -- SMS settings missing must not abort notification creation
      END;
    END IF;
  END LOOP;
END;
$function$;