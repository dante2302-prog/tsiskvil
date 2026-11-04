/* ROLLBACK (original policies):
CREATE POLICY "Anyone can view custom roles" ON public.custom_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can view company features" ON public.company_features FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can view organization info" ON public.organization_info FOR SELECT TO authenticated USING (true);
-- then drop the replacement policies created below.
*/

CREATE OR REPLACE FUNCTION public.get_enabled_features()
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH c AS (SELECT id FROM public.companies WHERE is_active = true ORDER BY created_at LIMIT 1)
  SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM c) THEN NULL
    ELSE COALESCE((SELECT array_agg(cf.feature_key) FROM public.company_features cf, c
       WHERE cf.company_id = c.id AND cf.is_enabled = true
         AND (cf.expires_at IS NULL OR cf.expires_at > now())), ARRAY[]::text[]) END
$$;

CREATE OR REPLACE FUNCTION public.is_feature_enabled(p_feature_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_feature(
    (SELECT id FROM public.companies WHERE is_active = true ORDER BY created_at LIMIT 1), p_feature_key)
$$;

CREATE OR REPLACE FUNCTION public.get_organization_display_name()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT organization_name FROM public.organization_info LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.get_my_custom_roles()
RETURNS TABLE (id uuid, name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT cr.id, cr.name FROM public.user_custom_roles ucr
  JOIN public.custom_roles cr ON cr.id = ucr.role_id
  WHERE ucr.user_id = auth.uid()
$$;

REVOKE ALL ON FUNCTION public.get_enabled_features() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_feature_enabled(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_organization_display_name() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_custom_roles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_enabled_features() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_feature_enabled(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_organization_display_name() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_custom_roles() TO authenticated;

DROP POLICY IF EXISTS "Anyone can view custom roles" ON public.custom_roles;
CREATE POLICY "Admin and HR can view custom roles" ON public.custom_roles FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role)));

DROP POLICY IF EXISTS "Anyone can view company features" ON public.company_features;
CREATE POLICY "Admin can view company features" ON public.company_features FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)));

DROP POLICY IF EXISTS "Anyone can view organization info" ON public.organization_info;
CREATE POLICY "Admin and HR can view organization info" ON public.organization_info FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::app_role)) OR (SELECT public.has_role(auth.uid(), 'hr_manager'::app_role)));