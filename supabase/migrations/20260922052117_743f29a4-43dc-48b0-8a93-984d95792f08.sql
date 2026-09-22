CREATE TABLE public.device_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  platform TEXT NOT NULL DEFAULT 'android',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.device_tokens TO authenticated;
GRANT ALL ON public.device_tokens TO service_role;

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own device tokens"
ON public.device_tokens FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE private.push_config (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

REVOKE ALL ON private.push_config FROM anon, authenticated;
GRANT ALL ON private.push_config TO service_role;

INSERT INTO private.push_config (key, value) VALUES
  ('webhook_secret', gen_random_uuid()::text),
  ('edge_url', 'https://fookshkjpwnqxszwykdv.supabase.co/functions/v1/send-push-notification');

CREATE OR REPLACE FUNCTION public.push_notify_on_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _secret TEXT;
  _url TEXT;
BEGIN
  SELECT value INTO _secret FROM private.push_config WHERE key = 'webhook_secret';
  SELECT value INTO _url FROM private.push_config WHERE key = 'edge_url';
  IF _secret IS NULL OR _url IS NULL THEN
    RETURN NEW;
  END IF;

  PERFORM net.http_post(
    url := _url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', _secret
    ),
    body := jsonb_build_object(
      'title', NEW.title,
      'body', NEW.message,
      'type', NEW.type,
      'target_audience', NEW.target_audience,
      'employee_ids', COALESCE(to_jsonb(NEW.employee_ids), 'null'::jsonb)
    )
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_push_notify_on_notification ON public.notifications;
CREATE TRIGGER trg_push_notify_on_notification
AFTER INSERT ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.push_notify_on_notification();