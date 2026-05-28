-- ============================================
-- 1. AI RESPONSE CACHE TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.ai_response_cache (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cache_key text NOT NULL UNIQUE,
  function_name text NOT NULL,
  prompt_hash text NOT NULL,
  response jsonb NOT NULL,
  model text,
  hit_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  last_accessed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_cache_key ON public.ai_response_cache(cache_key);
CREATE INDEX IF NOT EXISTS idx_ai_cache_expires ON public.ai_response_cache(expires_at);
CREATE INDEX IF NOT EXISTS idx_ai_cache_function ON public.ai_response_cache(function_name);

ALTER TABLE public.ai_response_cache ENABLE ROW LEVEL SECURITY;

-- Only service role / SECURITY DEFINER functions can read/write; no direct user access
CREATE POLICY "Admins can view AI cache stats"
ON public.ai_response_cache
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- ============================================
-- 2. AI CACHE HELPER FUNCTIONS
-- ============================================
CREATE OR REPLACE FUNCTION public.get_ai_cache(p_cache_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_response jsonb;
BEGIN
  UPDATE public.ai_response_cache
  SET hit_count = hit_count + 1,
      last_accessed_at = now()
  WHERE cache_key = p_cache_key
    AND expires_at > now()
  RETURNING response INTO v_response;
  
  RETURN v_response;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_ai_cache(
  p_cache_key text,
  p_function_name text,
  p_prompt_hash text,
  p_response jsonb,
  p_model text DEFAULT NULL,
  p_ttl_hours integer DEFAULT 168
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.ai_response_cache (
    cache_key, function_name, prompt_hash, response, model, expires_at
  ) VALUES (
    p_cache_key, p_function_name, p_prompt_hash, p_response, p_model,
    now() + (p_ttl_hours || ' hours')::interval
  )
  ON CONFLICT (cache_key) DO UPDATE
  SET response = EXCLUDED.response,
      expires_at = EXCLUDED.expires_at,
      last_accessed_at = now();
END;
$$;

-- ============================================
-- 3. AUDIT LOGS AUTO-CLEANUP (90 days)
-- ============================================
CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_audit_deleted integer := 0;
  v_cache_deleted integer := 0;
  v_sensitive_deleted integer := 0;
BEGIN
  -- Delete audit_logs older than 90 days, but keep critical ones for 1 year
  DELETE FROM public.audit_logs
  WHERE created_at < now() - interval '90 days'
    AND risk_level NOT IN ('critical');
  GET DIAGNOSTICS v_audit_deleted = ROW_COUNT;

  -- Delete critical audit logs older than 1 year
  DELETE FROM public.audit_logs
  WHERE created_at < now() - interval '365 days';
  
  -- Delete expired AI cache entries
  DELETE FROM public.ai_response_cache
  WHERE expires_at < now();
  GET DIAGNOSTICS v_cache_deleted = ROW_COUNT;

  -- Delete old sensitive_data_access_log (>180 days) if table exists
  BEGIN
    DELETE FROM public.sensitive_data_access_log
    WHERE created_at < now() - interval '180 days';
    GET DIAGNOSTICS v_sensitive_deleted = ROW_COUNT;
  EXCEPTION WHEN undefined_table THEN
    v_sensitive_deleted := 0;
  END;

  RETURN jsonb_build_object(
    'audit_logs_deleted', v_audit_deleted,
    'ai_cache_deleted', v_cache_deleted,
    'sensitive_logs_deleted', v_sensitive_deleted,
    'cleaned_at', now()
  );
END;
$$;

-- ============================================
-- 4. SCHEDULE DAILY CLEANUP (3:00 AM UTC)
-- ============================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('cleanup-old-audit-logs');
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

SELECT cron.schedule(
  'cleanup-old-audit-logs',
  '0 3 * * *',
  $$ SELECT public.cleanup_old_audit_logs(); $$
);