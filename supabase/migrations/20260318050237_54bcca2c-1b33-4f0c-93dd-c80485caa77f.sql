-- 1. Secure analytics_query: admin-only, SELECT-only, block system schemas
CREATE OR REPLACE FUNCTION public.analytics_query(query text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  result jsonb;
  normalized text;
BEGIN
  -- Only admins can execute
  IF NOT has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Unauthorized: admin role required';
  END IF;

  -- Only SELECT allowed
  normalized := upper(trim(query));
  IF NOT (normalized LIKE 'SELECT%' OR normalized LIKE 'WITH%') THEN
    RAISE EXCEPTION 'Only SELECT queries are allowed';
  END IF;

  -- Block system schemas
  IF normalized ~ '(AUTH\.|STORAGE\.|SUPABASE_FUNCTIONS\.|VAULT\.|REALTIME\.)' THEN
    RAISE EXCEPTION 'Access to system schemas is denied';
  END IF;

  -- Block dangerous operations hidden in subqueries
  IF normalized ~ '(INSERT |UPDATE |DELETE |DROP |TRUNCATE |ALTER |CREATE |GRANT |REVOKE )' THEN
    RAISE EXCEPTION 'Only read-only SELECT queries are allowed';
  END IF;

  EXECUTE query INTO result;
  RETURN result;
END;
$$;

-- 2. Create a safe function to list public table names (no raw SQL needed)
CREATE OR REPLACE FUNCTION public.get_public_table_names()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE(json_agg(tablename)::jsonb, '[]'::jsonb)
  FROM pg_tables
  WHERE schemaname = 'public';
$$;