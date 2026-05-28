-- Create audit trigger function for sensitive data access
CREATE OR REPLACE FUNCTION public.audit_sensitive_data_access()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_employee_id uuid;
BEGIN
  -- Get current user
  v_user_id := auth.uid();
  
  -- Get employee ID if accessing someone else's record
  IF TG_OP = 'SELECT' OR TG_OP = 'UPDATE' OR TG_OP = 'DELETE' THEN
    v_employee_id := OLD.employee_id;
  ELSE
    v_employee_id := NEW.employee_id;
  END IF;
  
  -- Log access to audit_logs (only if accessing someone else's record)
  IF v_employee_id != get_current_employee_id() OR get_current_employee_id() IS NULL THEN
    INSERT INTO public.audit_logs (
      user_id,
      action_type,
      resource_type,
      resource_id,
      status,
      risk_level,
      details
    ) VALUES (
      v_user_id,
      TG_OP,
      'disciplinary_actions',
      COALESCE(OLD.id, NEW.id),
      'success',
      'high',
      jsonb_build_object(
        'accessed_employee_id', v_employee_id,
        'action_type', COALESCE(OLD.action_type, NEW.action_type),
        'severity', COALESCE(OLD.severity, NEW.severity),
        'trigger_operation', TG_OP
      )
    );
  END IF;
  
  -- Return appropriate value based on operation
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;

-- Create trigger to audit INSERT, UPDATE, DELETE operations on disciplinary_actions
DROP TRIGGER IF EXISTS audit_disciplinary_actions_trigger ON public.disciplinary_actions;
CREATE TRIGGER audit_disciplinary_actions_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.disciplinary_actions
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_sensitive_data_access();

-- Add comment explaining the audit requirement
COMMENT ON TABLE public.disciplinary_actions IS 'Sensitive HR data - all access by non-owners is audited. Contains employee warnings, disciplinary reasons, and severity levels.';

-- Create a security definer function to log SELECT access (for manual use in application layer)
CREATE OR REPLACE FUNCTION public.log_disciplinary_record_view(p_record_id uuid, p_employee_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only log if viewing someone else's record
  IF p_employee_id != get_current_employee_id() OR get_current_employee_id() IS NULL THEN
    INSERT INTO public.audit_logs (
      user_id,
      action_type,
      resource_type,
      resource_id,
      status,
      risk_level,
      details
    ) VALUES (
      auth.uid(),
      'VIEW',
      'disciplinary_actions',
      p_record_id,
      'success',
      'high',
      jsonb_build_object(
        'accessed_employee_id', p_employee_id,
        'access_type', 'SELECT'
      )
    );
  END IF;
END;
$$;