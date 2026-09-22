CREATE OR REPLACE FUNCTION public.get_users_by_role(role_name text)
RETURNS TABLE(id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ur.user_id FROM public.user_roles ur WHERE ur.role::text = role_name
$$;
REVOKE ALL ON FUNCTION public.get_users_by_role(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_users_by_role(text) TO service_role;