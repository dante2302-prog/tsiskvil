CREATE OR REPLACE FUNCTION public.has_any_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles ur JOIN auth.users u ON u.id = ur.user_id WHERE ur.role = 'admin');
$$;
REVOKE ALL ON FUNCTION public.has_any_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_any_admin() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.bootstrap_admin_role(p_user_id uuid)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('bootstrap_admin'));
  IF public.has_any_admin() THEN RETURN false; END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (p_user_id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
  RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.bootstrap_admin_role(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_admin_role(uuid) TO service_role;