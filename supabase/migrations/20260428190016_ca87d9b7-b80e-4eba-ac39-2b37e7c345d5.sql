DO $$
DECLARE
  v_email_job_id bigint;
  v_backup_job_id bigint;
BEGIN
  SELECT jobid INTO v_email_job_id
  FROM cron.job
  WHERE jobname = 'process-email-queue'
  LIMIT 1;

  IF v_email_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(v_email_job_id, schedule => '*/5 * * * *');
  END IF;

  SELECT jobid INTO v_backup_job_id
  FROM cron.job
  WHERE jobname = 'scheduled-database-backup'
  LIMIT 1;

  IF v_backup_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(v_backup_job_id, schedule => '0 2 * * *');
  END IF;
END $$;

DELETE FROM cron.job_run_details
WHERE start_time < now() - interval '7 days';