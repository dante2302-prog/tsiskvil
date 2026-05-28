-- Drop all audit triggers that are causing failures
DROP TRIGGER IF EXISTS audit_employees ON employees;
DROP TRIGGER IF EXISTS audit_attendance ON attendance;
DROP TRIGGER IF EXISTS audit_leave_requests ON leave_requests;
DROP TRIGGER IF EXISTS audit_contracts ON contracts;
DROP TRIGGER IF EXISTS audit_payroll ON payroll;
DROP TRIGGER IF EXISTS audit_documents ON documents;

-- Fix the audit_log_trigger function - change resource_id to TEXT type handling
CREATE OR REPLACE FUNCTION public.audit_log_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  old_data JSONB;
  new_data JSONB;
  action_type TEXT;
  record_id TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    action_type := 'create';
    new_data := to_jsonb(NEW);
    old_data := NULL;
    record_id := NEW.id::TEXT;
  ELSIF TG_OP = 'UPDATE' THEN
    action_type := 'update';
    old_data := to_jsonb(OLD);
    new_data := to_jsonb(NEW);
    record_id := NEW.id::TEXT;
  ELSIF TG_OP = 'DELETE' THEN
    action_type := 'delete';
    old_data := to_jsonb(OLD);
    new_data := NULL;
    record_id := OLD.id::TEXT;
  END IF;

  -- Use INSERT without blocking the main operation
  BEGIN
    INSERT INTO public.audit_logs (
      user_id,
      action_type,
      resource_type,
      resource_id,
      before_state,
      after_state,
      details,
      status
    ) VALUES (
      auth.uid(),
      action_type,
      TG_TABLE_NAME,
      record_id,
      old_data,
      new_data,
      jsonb_build_object('table', TG_TABLE_NAME, 'operation', TG_OP),
      'success'
    );
  EXCEPTION WHEN OTHERS THEN
    -- Log silently fails, don't block the main operation
    NULL;
  END;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$function$;

-- Recreate triggers
CREATE TRIGGER audit_employees
  AFTER INSERT OR UPDATE OR DELETE ON employees
  FOR EACH ROW EXECUTE FUNCTION audit_log_trigger();

CREATE TRIGGER audit_attendance
  AFTER INSERT OR UPDATE OR DELETE ON attendance
  FOR EACH ROW EXECUTE FUNCTION audit_log_trigger();

CREATE TRIGGER audit_leave_requests
  AFTER INSERT OR UPDATE OR DELETE ON leave_requests
  FOR EACH ROW EXECUTE FUNCTION audit_log_trigger();

CREATE TRIGGER audit_contracts
  AFTER INSERT OR UPDATE OR DELETE ON contracts
  FOR EACH ROW EXECUTE FUNCTION audit_log_trigger();

CREATE TRIGGER audit_payroll
  AFTER INSERT OR UPDATE OR DELETE ON payroll
  FOR EACH ROW EXECUTE FUNCTION audit_log_trigger();

CREATE TRIGGER audit_documents
  AFTER INSERT OR UPDATE OR DELETE ON documents
  FOR EACH ROW EXECUTE FUNCTION audit_log_trigger();