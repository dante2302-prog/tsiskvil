CREATE TABLE public.background_job_config (
 id boolean PRIMARY KEY DEFAULT true CHECK (id),
 function_base_url text NOT NULL,
 cron_secret text NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.background_job_config TO service_role;
ALTER TABLE public.background_job_config ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.invoke_background_job(function_name text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE config public.background_job_config%ROWTYPE; request_id bigint;
BEGIN
 IF function_name NOT IN ('auto-checkout','daily-notifications','compliance-check','attendance-reminders','auto-lateness-check','contract-expiry-notifications','document-reminders','overtime-reminder','calculate-attendance-points','check-missing-schedules') THEN
  RAISE EXCEPTION 'Unsupported background function';
 END IF;
 SELECT * INTO config FROM public.background_job_config WHERE id = true;
 IF NOT FOUND OR length(config.cron_secret) = 0 THEN RAISE EXCEPTION 'Background jobs not configured'; END IF;
 SELECT net.http_post(url := config.function_base_url || '/' || function_name,
 headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', config.cron_secret),
 body := jsonb_build_object('time', now())) INTO request_id;
 RETURN request_id;
END;
$$;
REVOKE ALL ON FUNCTION public.invoke_background_job(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invoke_background_job(text) TO service_role;

DO $$
DECLARE job record; fn text;
BEGIN
 FOR job IN SELECT jobid, command FROM cron.job LOOP
  IF job.command LIKE '%/auto-attendance%' THEN
   PERFORM cron.unschedule(job.jobid);
  ELSE
   fn := substring(job.command FROM '/functions/v1/([a-z-]+)');
   IF fn = ANY(ARRAY['auto-checkout','daily-notifications','compliance-check','attendance-reminders','auto-lateness-check','contract-expiry-notifications','document-reminders','overtime-reminder','calculate-attendance-points','check-missing-schedules']) THEN
    PERFORM cron.alter_job(job.jobid, command := format('SELECT public.invoke_background_job(%L);', fn));
   END IF;
  END IF;
 END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.protect_last_admin_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
 IF OLD.role::text = 'admin' AND (TG_OP = 'DELETE' OR NEW.role::text <> 'admin' OR NEW.user_id <> OLD.user_id) THEN
  PERFORM pg_advisory_xact_lock(94682173);
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role::text = 'admin' AND user_id <> OLD.user_id) THEN
   RAISE EXCEPTION 'last_admin_deletion_forbidden';
  END IF;
 END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER prevent_last_admin_removal BEFORE DELETE OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.protect_last_admin_role();
COMMENT ON TABLE public.background_job_config IS 'Service-only runtime cron configuration. Never store secrets or project JWTs in migration files.';