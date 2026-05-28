
-- =============================================
-- 1. SOFT DELETE: Add deleted_at to main tables
-- =============================================

-- Employees table
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Documents table
ALTER TABLE public.documents 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Leave requests table
ALTER TABLE public.leave_requests 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Contracts table
ALTER TABLE public.contracts 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Attendance table
ALTER TABLE public.attendance 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Candidates table
ALTER TABLE public.candidates 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL;

-- Create indexes for soft delete queries
CREATE INDEX IF NOT EXISTS idx_employees_deleted_at ON public.employees(deleted_at);
CREATE INDEX IF NOT EXISTS idx_documents_deleted_at ON public.documents(deleted_at);
CREATE INDEX IF NOT EXISTS idx_leave_requests_deleted_at ON public.leave_requests(deleted_at);
CREATE INDEX IF NOT EXISTS idx_contracts_deleted_at ON public.contracts(deleted_at);
CREATE INDEX IF NOT EXISTS idx_attendance_deleted_at ON public.attendance(deleted_at);
CREATE INDEX IF NOT EXISTS idx_candidates_deleted_at ON public.candidates(deleted_at);

-- =============================================
-- 2. SOFT DELETE FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION public.soft_delete_record(
  p_table_name TEXT,
  p_record_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  EXECUTE format('UPDATE %I SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL', p_table_name)
  USING p_record_id;
  
  RETURN FOUND;
END;
$$;

-- =============================================
-- 3. RESTORE FUNCTION
-- =============================================

CREATE OR REPLACE FUNCTION public.restore_deleted_record(
  p_table_name TEXT,
  p_record_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  EXECUTE format('UPDATE %I SET deleted_at = NULL WHERE id = $1 AND deleted_at IS NOT NULL', p_table_name)
  USING p_record_id;
  
  RETURN FOUND;
END;
$$;

-- =============================================
-- 4. IP ANOMALY DETECTION TABLE
-- =============================================

CREATE TABLE IF NOT EXISTS public.login_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  country TEXT,
  city TEXT,
  is_suspicious BOOLEAN DEFAULT FALSE,
  anomaly_reason TEXT,
  login_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.login_history ENABLE ROW LEVEL SECURITY;

-- Admins can view all login history
CREATE POLICY "Admins can view all login history"
ON public.login_history
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));

-- Users can view their own login history
CREATE POLICY "Users can view own login history"
ON public.login_history
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- System can insert login history
CREATE POLICY "System can insert login history"
ON public.login_history
FOR INSERT
TO authenticated
WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_login_history_user_id ON public.login_history(user_id);
CREATE INDEX IF NOT EXISTS idx_login_history_ip_address ON public.login_history(ip_address);
CREATE INDEX IF NOT EXISTS idx_login_history_is_suspicious ON public.login_history(is_suspicious);

-- =============================================
-- 5. FUNCTION TO CHECK LOGIN ANOMALY
-- =============================================

CREATE OR REPLACE FUNCTION public.check_login_anomaly(
  p_user_id UUID,
  p_email TEXT,
  p_ip_address TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_known_ips TEXT[];
  v_last_login RECORD;
  v_is_suspicious BOOLEAN := FALSE;
  v_anomaly_reason TEXT := NULL;
  v_login_count INTEGER;
BEGIN
  -- Get known IPs for this user (last 30 days)
  SELECT ARRAY_AGG(DISTINCT ip_address) INTO v_known_ips
  FROM public.login_history
  WHERE user_id = p_user_id
    AND ip_address IS NOT NULL
    AND login_at > NOW() - INTERVAL '30 days';

  -- Get last login
  SELECT * INTO v_last_login
  FROM public.login_history
  WHERE user_id = p_user_id
  ORDER BY login_at DESC
  LIMIT 1;

  -- Count total logins
  SELECT COUNT(*) INTO v_login_count
  FROM public.login_history
  WHERE user_id = p_user_id;

  -- Check if this is a new IP
  IF v_known_ips IS NOT NULL AND p_ip_address IS NOT NULL AND NOT p_ip_address = ANY(v_known_ips) THEN
    v_is_suspicious := TRUE;
    v_anomaly_reason := 'ახალი IP მისამართი: ' || p_ip_address;
  END IF;

  -- Check if login count > 0 but IP never seen (first time from this IP after having history)
  IF v_login_count > 5 AND v_known_ips IS NOT NULL AND p_ip_address IS NOT NULL AND NOT p_ip_address = ANY(v_known_ips) THEN
    v_is_suspicious := TRUE;
    v_anomaly_reason := COALESCE(v_anomaly_reason, '') || ' | მომხმარებელს აქვს ისტორია, მაგრამ ეს IP ახალია';
  END IF;

  RETURN jsonb_build_object(
    'is_suspicious', v_is_suspicious,
    'anomaly_reason', v_anomaly_reason,
    'known_ips', v_known_ips,
    'login_count', v_login_count
  );
END;
$$;

-- =============================================
-- 6. FUNCTION TO LOG LOGIN AND CHECK ANOMALY
-- =============================================

CREATE OR REPLACE FUNCTION public.log_login_with_anomaly_check(
  p_user_id UUID,
  p_email TEXT,
  p_ip_address TEXT,
  p_user_agent TEXT,
  p_country TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_anomaly_result JSONB;
  v_is_suspicious BOOLEAN;
  v_anomaly_reason TEXT;
  v_login_id UUID;
BEGIN
  -- Check for anomaly
  v_anomaly_result := public.check_login_anomaly(p_user_id, p_email, p_ip_address);
  v_is_suspicious := (v_anomaly_result->>'is_suspicious')::BOOLEAN;
  v_anomaly_reason := v_anomaly_result->>'anomaly_reason';

  -- Insert login history
  INSERT INTO public.login_history (
    user_id,
    email,
    ip_address,
    user_agent,
    country,
    city,
    is_suspicious,
    anomaly_reason
  ) VALUES (
    p_user_id,
    p_email,
    p_ip_address,
    p_user_agent,
    p_country,
    p_city,
    v_is_suspicious,
    v_anomaly_reason
  ) RETURNING id INTO v_login_id;

  -- If suspicious, create notification for admins
  IF v_is_suspicious THEN
    INSERT INTO public.notifications (
      title,
      message,
      type,
      target_audience,
      user_id
    )
    SELECT 
      '⚠️ საეჭვო შესვლა აღმოჩენილია',
      'მომხმარებელი ' || p_email || ' შემოვიდა უცნობი IP მისამართიდან: ' || COALESCE(p_ip_address, 'უცნობი') || 
      CASE WHEN p_country IS NOT NULL THEN ' (' || p_country || ')' ELSE '' END ||
      '. მიზეზი: ' || COALESCE(v_anomaly_reason, 'ახალი ლოკაცია'),
      'general',
      'specific',
      ur.user_id
    FROM user_roles ur
    WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  RETURN jsonb_build_object(
    'login_id', v_login_id,
    'is_suspicious', v_is_suspicious,
    'anomaly_reason', v_anomaly_reason
  );
END;
$$;
