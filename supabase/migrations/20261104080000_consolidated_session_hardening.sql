-- Consolidated, idempotent snapshot of the 2026 Oct–Nov hardening session
-- (originally applied via drizzle/migrations 0013, 0025–0030).
-- Safe to re-run. Contains NO secrets or JWTs: the cron secret lives only in
-- public.background_job_config and is written at runtime by the admin-only
-- configure-background-jobs function.

SET check_function_bodies = off;
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- 1. Tables ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text NOT NULL,
  window_start timestamptz NOT NULL,
  count integer NOT NULL DEFAULT 1,
  PRIMARY KEY (key, window_start)
);
CREATE INDEX IF NOT EXISTS rate_limits_cleanup_idx ON public.rate_limits (window_start);
GRANT ALL ON public.rate_limits TO service_role;
REVOKE ALL ON public.rate_limits FROM anon, authenticated;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.background_job_config (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  function_base_url text NOT NULL,
  cron_secret text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.background_job_config TO service_role;
REVOKE ALL ON public.background_job_config FROM anon, authenticated;
ALTER TABLE public.background_job_config ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.background_job_config IS 'Service-only runtime cron configuration. Never store secrets or project JWTs in migration files.';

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

-- 2. Functions (exported from the live database) ----------------------------
CREATE OR REPLACE FUNCTION public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_start timestamptz; v_count integer;
BEGIN
 IF p_key IS NULL OR length(p_key) NOT BETWEEN 1 AND 512 OR p_max NOT BETWEEN 1 AND 1000000 OR p_window_seconds NOT BETWEEN 1 AND 86400 THEN RAISE EXCEPTION 'Invalid rate limit configuration'; END IF;
 v_start := to_timestamp(floor(extract(epoch FROM clock_timestamp()) / p_window_seconds) * p_window_seconds);
 INSERT INTO public.rate_limits AS rl(key, window_start, count) VALUES(p_key,v_start,1)
 ON CONFLICT(key,window_start) DO UPDATE SET count = LEAST(rl.count + 1, 1000001) RETURNING count INTO v_count;
 RETURN jsonb_build_object('allowed',v_count <= p_max,'remaining',greatest(p_max-v_count,0),'resetTime',extract(epoch FROM (v_start + make_interval(secs => p_window_seconds))) * 1000);
END; $function$
;

CREATE OR REPLACE FUNCTION public.get_enabled_features()
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH c AS (SELECT id FROM public.companies WHERE is_active = true ORDER BY created_at LIMIT 1)
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM c) THEN NULL
    ELSE COALESCE((SELECT array_agg(cf.feature_key) FROM public.company_features cf, c
       WHERE cf.company_id = c.id AND cf.is_enabled = true
         AND (cf.expires_at IS NULL OR cf.expires_at > now())), ARRAY[]::text[]) END
$function$
;

CREATE OR REPLACE FUNCTION public.get_my_custom_roles()
 RETURNS TABLE(id uuid, name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT cr.id, cr.name FROM public.user_custom_roles ucr
  JOIN public.custom_roles cr ON cr.id = ucr.role_id
  WHERE ucr.user_id = auth.uid()
$function$
;

CREATE OR REPLACE FUNCTION public.get_organization_display_name()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT organization_name FROM public.organization_info LIMIT 1
$function$
;

CREATE OR REPLACE FUNCTION public.has_any_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin');
$function$
;

CREATE OR REPLACE FUNCTION public.invoke_background_job(function_name text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.is_feature_enabled(p_feature_key text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT public.has_feature(
    (SELECT id FROM public.companies WHERE is_active = true ORDER BY created_at LIMIT 1), p_feature_key)
$function$
;

CREATE OR REPLACE FUNCTION public.set_employee_avatar(_employee_id uuid, _avatar_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.can_manage_employee_photo(_employee_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  IF _avatar_url IS NOT NULL AND length(_avatar_url) > 2048 THEN
    RAISE EXCEPTION 'Invalid avatar url';
  END IF;
  UPDATE public.employees SET avatar_url = _avatar_url WHERE id = _employee_id;
END $function$
;

CREATE OR REPLACE FUNCTION public.protect_last_admin_role()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.can_manage_employee_photo(_employee_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.employees e WHERE e.id = _employee_id AND e.user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.employees emp
      JOIN public.departments d ON d.name = emp.department
      JOIN public.employees mgr ON mgr.id = d.manager_id
      WHERE emp.id = _employee_id AND mgr.user_id = auth.uid())
  )
$function$
;


-- 3. Function privileges -----------------------------------------------------
REVOKE ALL ON FUNCTION public.check_rate_limit(text,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text,integer,integer) TO service_role;
REVOKE ALL ON FUNCTION public.invoke_background_job(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.invoke_background_job(text) TO service_role;
REVOKE ALL ON FUNCTION public.get_enabled_features() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_feature_enabled(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_organization_display_name() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_custom_roles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_enabled_features() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_feature_enabled(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_organization_display_name() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_custom_roles() TO authenticated;
REVOKE ALL ON FUNCTION public.set_employee_avatar(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_employee_avatar(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_employee_photo(uuid) TO authenticated;

-- 4. Trigger: protect the last admin ----------------------------------------
DROP TRIGGER IF EXISTS prevent_last_admin_removal ON public.user_roles;
CREATE TRIGGER prevent_last_admin_removal BEFORE DELETE OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_admin_role();

-- 5. Policies ----------------------------------------------------------------
DROP POLICY IF EXISTS "Admin and HR can view cron run log" ON public.cron_run_log;
CREATE POLICY "Admin and HR can view cron run log" ON public.cron_run_log FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role)));

DROP POLICY IF EXISTS "Anyone can view custom roles" ON public.custom_roles;
DROP POLICY IF EXISTS "Admin and HR can view custom roles" ON public.custom_roles;
CREATE POLICY "Admin and HR can view custom roles" ON public.custom_roles FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role)));

DROP POLICY IF EXISTS "Anyone can view company features" ON public.company_features;
DROP POLICY IF EXISTS "Admin can view company features" ON public.company_features;
CREATE POLICY "Admin can view company features" ON public.company_features FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

DROP POLICY IF EXISTS "Anyone can view organization info" ON public.organization_info;
DROP POLICY IF EXISTS "Admin and HR can view organization info" ON public.organization_info;
CREATE POLICY "Admin and HR can view organization info" ON public.organization_info FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role)));

-- 6. Cron schedules (UTC). Each job is re-created so re-runs are idempotent.
DO $$
DECLARE j record;
BEGIN
  FOR j IN SELECT * FROM (VALUES
    ('bg-auto-checkout',                 '*/30 * * * *', $c$SELECT public.invoke_background_job('auto-checkout');$c$),
    ('bg-attendance-reminders',          '*/30 * * * *', $c$SELECT public.invoke_background_job('attendance-reminders');$c$),
    ('bg-auto-lateness-check',           '*/30 * * * *', $c$SELECT public.invoke_background_job('auto-lateness-check');$c$),
    ('bg-calculate-attendance-points',   '15 20 * * *',  $c$SELECT public.invoke_background_job('calculate-attendance-points');$c$),
    ('bg-check-missing-schedules',       '0 14 * * *',   $c$SELECT public.invoke_background_job('check-missing-schedules');$c$),
    ('bg-compliance-check',              '0 4 * * 1',    $c$SELECT public.invoke_background_job('compliance-check');$c$),
    ('bg-contract-expiry-notifications', '30 5 * * *',   $c$SELECT public.invoke_background_job('contract-expiry-notifications');$c$),
    ('bg-daily-notifications',           '0 5 * * *',    $c$SELECT public.invoke_background_job('daily-notifications');$c$),
    ('bg-document-reminders',            '30 5 * * *',   $c$SELECT public.invoke_background_job('document-reminders');$c$),
    ('bg-overtime-reminder',             '30 14 * * 1-5',$c$SELECT public.invoke_background_job('overtime-reminder');$c$),
    ('rate-limits-daily-cleanup',        '0 2 * * *',    $c$DELETE FROM public.rate_limits WHERE window_start < now() - interval '1 day'$c$)
  ) AS t(jobname, sched, cmd)
  LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = j.jobname) THEN
      PERFORM cron.unschedule(j.jobname);
    END IF;
    PERFORM cron.schedule(j.jobname, j.sched, j.cmd);
  END LOOP;
END $$;
