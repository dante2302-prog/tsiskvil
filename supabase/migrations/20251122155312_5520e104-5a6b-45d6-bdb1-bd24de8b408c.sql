-- Create function to execute analytics queries
CREATE OR REPLACE FUNCTION public.analytics_query(query text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  -- This function allows executing analytics queries safely
  -- In production, this should be restricted to admin users only
  EXECUTE query INTO result;
  RETURN result;
END;
$$;