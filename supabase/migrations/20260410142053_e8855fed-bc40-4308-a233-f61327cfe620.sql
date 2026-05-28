
-- 1. integration_settings — mask secrets
DROP POLICY IF EXISTS "Only admins can view integration settings" ON public.integration_settings;
DROP POLICY IF EXISTS "Admins can view integration settings" ON public.integration_settings;
DROP POLICY IF EXISTS "Admins can view integration settings masked" ON public.integration_settings;

CREATE POLICY "Admins can view integration settings"
ON public.integration_settings
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE VIEW public.integration_settings_safe
WITH (security_invoker = on) AS
SELECT 
  id, provider, client_id,
  CASE WHEN client_secret IS NOT NULL THEN '••••••••' || RIGHT(client_secret, 4) ELSE NULL END AS client_secret_masked,
  is_active, settings, created_at, updated_at, created_by
FROM public.integration_settings;

CREATE OR REPLACE FUNCTION public.get_integration_secret(p_provider text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
DECLARE v_secret text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  INSERT INTO public.audit_logs (user_id, action_type, resource_type, status, risk_level, details)
  VALUES (auth.uid(), 'ACCESS_SECRET', 'integration_settings', 'completed', 'critical',
    jsonb_build_object('provider', p_provider, 'timestamp', now()));
  SELECT client_secret INTO v_secret FROM public.integration_settings WHERE provider = p_provider LIMIT 1;
  RETURN v_secret;
END; $$;

REVOKE EXECUTE ON FUNCTION public.get_integration_secret FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_integration_secret TO authenticated;

-- 2. user_roles — fix race condition
DROP POLICY IF EXISTS "First user can self-assign admin" ON public.user_roles;

CREATE OR REPLACE FUNCTION public.bootstrap_admin_role(p_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('bootstrap_admin'));
  IF public.has_any_admin() THEN RETURN false; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
  RETURN true;
END; $$;

REVOKE EXECUTE ON FUNCTION public.bootstrap_admin_role FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin_role TO authenticated;

-- 3. contacts — restrict access
DROP POLICY IF EXISTS "Anyone authenticated can view contacts" ON public.contacts;
DROP POLICY IF EXISTS "Authenticated users can view contacts" ON public.contacts;
DROP POLICY IF EXISTS "Creator or admin/HR can view contacts" ON public.contacts;

CREATE POLICY "Creator or admin/HR can view contacts"
ON public.contacts
FOR SELECT
TO authenticated
USING (
  created_by::uuid = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);
