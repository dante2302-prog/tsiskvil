-- Shift-aware schedules: auto-checkout every 30 min; reminders/lateness daily (all weekdays), every 30 min; functions are idempotent per Tbilisi date.
DO $$
DECLARE j record;
BEGIN
  FOR j IN SELECT * FROM (VALUES
    ('bg-auto-checkout', '*/30 * * * *', 'auto-checkout'),
    ('bg-attendance-reminders', '*/30 * * * *', 'attendance-reminders'),
    ('bg-auto-lateness-check', '*/30 * * * *', 'auto-lateness-check')
  ) AS t(jobname, sched, fn)
  LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = j.jobname) THEN
      PERFORM cron.unschedule(j.jobname);
    END IF;
    PERFORM cron.schedule(j.jobname, j.sched, format('SELECT public.invoke_background_job(%L);', j.fn));
  END LOOP;
END $$;