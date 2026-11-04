CREATE TABLE IF NOT EXISTS public.cron_run_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job_name text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL,
  http_status integer
);
CREATE INDEX IF NOT EXISTS cron_run_log_job_started_idx ON public.cron_run_log (job_name, started_at DESC);
GRANT SELECT ON public.cron_run_log TO authenticated;
GRANT ALL ON public.cron_run_log TO service_role;
ALTER TABLE public.cron_run_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin and HR can view cron run log" ON public.cron_run_log FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role)));

-- Schedules (UTC; Asia/Tbilisi = UTC+4). Idempotent: drop same-named job first.
-- Every job calls the whitelisted dispatcher, which reads the x-cron-secret from background_job_config.
DO $$
DECLARE j record; existing bigint;
BEGIN
  FOR j IN SELECT * FROM (VALUES
    ('bg-auto-checkout','30 19 * * *','auto-checkout'),
    ('bg-daily-notifications','0 5 * * *','daily-notifications'),
    ('bg-attendance-reminders','45 4 * * 1-5','attendance-reminders'),
    ('bg-auto-lateness-check','15 6 * * 1-5','auto-lateness-check'),
    ('bg-check-missing-schedules','0 14 * * *','check-missing-schedules'),
    ('bg-contract-expiry-notifications','30 5 * * *','contract-expiry-notifications'),
    ('bg-document-reminders','30 5 * * *','document-reminders'),
    ('bg-overtime-reminder','30 14 * * 1-5','overtime-reminder'),
    ('bg-calculate-attendance-points','15 20 * * *','calculate-attendance-points'),
    ('bg-compliance-check','0 4 * * 1','compliance-check')
  ) AS t(jobname, sched, fn) LOOP
    FOR existing IN SELECT jobid FROM cron.job WHERE jobname = j.jobname LOOP
      PERFORM cron.unschedule(existing);
    END LOOP;
    PERFORM cron.schedule(j.jobname, j.sched, format('SELECT public.invoke_background_job(%L);', j.fn));
  END LOOP;
END $$;