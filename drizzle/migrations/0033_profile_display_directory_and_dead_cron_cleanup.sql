CREATE OR REPLACE VIEW public.profiles_directory
WITH (security_invoker = off) AS
SELECT id, full_name, avatar_url FROM public.profiles;
REVOKE ALL ON public.profiles_directory FROM anon, public;
GRANT SELECT ON public.profiles_directory TO authenticated;
DROP POLICY IF EXISTS "Authenticated users can view profiles" ON public.profiles;
REVOKE ALL ON public.profiles FROM anon;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'daily-auto-attendance') THEN
    PERFORM cron.unschedule('daily-auto-attendance');
  END IF;
END $$;