CREATE TABLE IF NOT EXISTS public.attendance_archive (
  LIKE public.attendance INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs_archive (
  LIKE public.audit_logs INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
  archived_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attendance_archive_employee_date 
  ON public.attendance_archive(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_archive_archived_at 
  ON public.attendance_archive(archived_at);

CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_created 
  ON public.audit_logs_archive(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_archive_archived_at 
  ON public.audit_logs_archive(archived_at);

ALTER TABLE public.attendance_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view attendance archive" ON public.attendance_archive;
CREATE POLICY "Admins can view attendance archive"
  ON public.attendance_archive
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

DROP POLICY IF EXISTS "Admins can view audit logs archive" ON public.audit_logs_archive;
CREATE POLICY "Admins can view audit logs archive"
  ON public.audit_logs_archive
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.archive_old_attendance()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  moved_count INTEGER := 0;
  cutoff_date DATE := (CURRENT_DATE - INTERVAL '2 years')::date;
BEGIN
  WITH moved AS (
    DELETE FROM public.attendance
    WHERE date < cutoff_date
    RETURNING *
  )
  INSERT INTO public.attendance_archive
  SELECT *, now() FROM moved;
  
  GET DIAGNOSTICS moved_count = ROW_COUNT;
  
  RETURN jsonb_build_object(
    'archived_count', moved_count,
    'cutoff_date', cutoff_date,
    'executed_at', now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.archive_old_audit_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  moved_count INTEGER := 0;
  cutoff_date TIMESTAMPTZ := now() - INTERVAL '1 year';
BEGIN
  WITH moved AS (
    DELETE FROM public.audit_logs
    WHERE created_at < cutoff_date
    RETURNING *
  )
  INSERT INTO public.audit_logs_archive
  SELECT *, now() FROM moved;
  
  GET DIAGNOSTICS moved_count = ROW_COUNT;
  
  RETURN jsonb_build_object(
    'archived_count', moved_count,
    'cutoff_date', cutoff_date,
    'executed_at', now()
  );
END;
$$;

CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $$
BEGIN
  PERFORM cron.unschedule('archive-old-attendance-monthly');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule('archive-old-audit-logs-monthly');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'archive-old-attendance-monthly',
  '0 3 1 * *',
  $$ SELECT public.archive_old_attendance(); $$
);

SELECT cron.schedule(
  'archive-old-audit-logs-monthly',
  '15 3 1 * *',
  $$ SELECT public.archive_old_audit_logs(); $$
);