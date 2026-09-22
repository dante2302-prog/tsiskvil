CREATE OR REPLACE FUNCTION public.verify_push_secret(_secret TEXT)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM private.push_config
    WHERE key = 'webhook_secret' AND value = _secret
  );
$$;

REVOKE EXECUTE ON FUNCTION public.verify_push_secret(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_push_secret(TEXT) TO service_role;