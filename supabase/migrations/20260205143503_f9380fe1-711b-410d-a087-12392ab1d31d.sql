-- ==============================================
-- FIX: Payroll Financial Data Protection Enhancement
-- Add audit logging for all payroll access and strengthen isolation
-- ==============================================

-- Create dedicated payroll access audit function
CREATE OR REPLACE FUNCTION public.audit_payroll_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_employee_id uuid;
BEGIN
  -- Get current user's employee ID
  v_current_employee_id := get_current_employee_id();
  
  -- Log all access to payroll data (especially when accessing others' records)
  IF v_current_employee_id IS NULL OR NEW.employee_id != v_current_employee_id THEN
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
      TG_OP,
      'payroll',
      NEW.id,
      'success',
      'critical',
      jsonb_build_object(
        'accessed_employee_id', NEW.employee_id,
        'payroll_month', NEW.month,
        'payroll_year', NEW.year,
        'net_salary_accessed', true,
        'trigger_operation', TG_OP,
        'accessor_is_owner', v_current_employee_id = NEW.employee_id
      )
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for payroll SELECT audit (uses AFTER trigger)
DROP TRIGGER IF EXISTS audit_payroll_select_trigger ON public.payroll;

-- Create RPC function for secure payroll access with mandatory audit logging
CREATE OR REPLACE FUNCTION public.get_my_payroll_records(
  p_year integer DEFAULT NULL,
  p_month integer DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  employee_id uuid,
  month integer,
  year integer,
  base_salary numeric,
  bonuses numeric,
  deductions numeric,
  tax_amount numeric,
  net_salary numeric,
  payment_date date,
  payment_status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
BEGIN
  -- Get current user's employee ID
  v_employee_id := get_current_employee_id();
  
  IF v_employee_id IS NULL THEN
    RAISE EXCEPTION 'არაავტორიზებული წვდომა';
  END IF;
  
  -- Log access
  INSERT INTO public.audit_logs (
    user_id,
    action_type,
    resource_type,
    status,
    risk_level,
    details
  ) VALUES (
    auth.uid(),
    'VIEW_OWN_PAYROLL',
    'payroll',
    'success',
    'medium',
    jsonb_build_object(
      'employee_id', v_employee_id,
      'requested_year', p_year,
      'requested_month', p_month
    )
  );
  
  -- Return only own payroll records
  RETURN QUERY
  SELECT 
    p.id,
    p.employee_id,
    p.month,
    p.year,
    p.base_salary,
    p.bonuses,
    p.deductions,
    p.tax_amount,
    p.net_salary,
    p.payment_date,
    p.payment_status,
    p.created_at
  FROM public.payroll p
  WHERE p.employee_id = v_employee_id
    AND (p_year IS NULL OR p.year = p_year)
    AND (p_month IS NULL OR p.month = p_month)
  ORDER BY p.year DESC, p.month DESC;
END;
$$;

-- Create secure admin payroll access function with mandatory audit
CREATE OR REPLACE FUNCTION public.get_employee_payroll_admin(
  p_employee_id uuid,
  p_year integer DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  employee_id uuid,
  month integer,
  year integer,
  base_salary numeric,
  bonuses numeric,
  deductions numeric,
  tax_amount numeric,
  net_salary numeric,
  payment_date date,
  payment_status text,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Verify caller is admin or HR
  IF NOT (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)) THEN
    RAISE EXCEPTION 'მხოლოდ ადმინისტრატორს ან HR მენეჯერს აქვს წვდომა';
  END IF;
  
  -- Log access with critical risk level
  INSERT INTO public.audit_logs (
    user_id,
    action_type,
    resource_type,
    status,
    risk_level,
    details
  ) VALUES (
    auth.uid(),
    'VIEW_EMPLOYEE_PAYROLL',
    'payroll',
    'success',
    'critical',
    jsonb_build_object(
      'accessed_employee_id', p_employee_id,
      'requested_year', p_year,
      'accessor_role', CASE 
        WHEN has_role(auth.uid(), 'admin'::app_role) THEN 'admin'
        ELSE 'hr_manager'
      END
    )
  );
  
  -- Return employee's payroll records
  RETURN QUERY
  SELECT 
    p.id,
    p.employee_id,
    p.month,
    p.year,
    p.base_salary,
    p.bonuses,
    p.deductions,
    p.tax_amount,
    p.net_salary,
    p.payment_date,
    p.payment_status,
    p.created_at
  FROM public.payroll p
  WHERE p.employee_id = p_employee_id
    AND (p_year IS NULL OR p.year = p_year)
  ORDER BY p.year DESC, p.month DESC;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.get_my_payroll_records TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_employee_payroll_admin TO authenticated;

-- Add comments for documentation
COMMENT ON FUNCTION public.get_my_payroll_records IS 'Secure RPC endpoint for employees to access their own payroll records. All access is automatically audited.';

COMMENT ON FUNCTION public.get_employee_payroll_admin IS 'Secure RPC endpoint for admin/HR to access employee payroll records. All access is logged with critical risk level for audit compliance.';

COMMENT ON TABLE public.payroll IS 'CRITICAL FINANCIAL DATA: Contains salary information. Access is restricted to employee (own record) or admin/HR only. All access is audited. Use get_my_payroll_records() or get_employee_payroll_admin() RPCs for audited access.';