CREATE OR REPLACE FUNCTION public.log_login_with_anomaly_check(p_user_id uuid, p_email text, p_ip_address text, p_user_agent text, p_country text DEFAULT NULL::text, p_city text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_anomaly_result JSONB;
  v_is_suspicious BOOLEAN;
  v_anomaly_reason TEXT;
  v_login_id UUID;
BEGIN
  v_anomaly_result := public.check_login_anomaly(p_user_id, p_email, p_ip_address);
  v_is_suspicious := (v_anomaly_result->>'is_suspicious')::BOOLEAN;
  v_anomaly_reason := v_anomaly_result->>'anomaly_reason';

  INSERT INTO public.login_history (
    user_id, email, ip_address, user_agent, country, city, is_suspicious, anomaly_reason
  ) VALUES (
    p_user_id, p_email, p_ip_address, p_user_agent, p_country, p_city, v_is_suspicious, v_anomaly_reason
  ) RETURNING id INTO v_login_id;

  -- Notifications for suspicious logins are intentionally disabled (too noisy).
  -- Suspicious logins remain available in login_history for admin review.

  RETURN jsonb_build_object(
    'login_id', v_login_id,
    'is_suspicious', v_is_suspicious,
    'anomaly_reason', v_anomaly_reason
  );
END;
$function$;