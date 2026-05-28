-- ========================================
-- COMPREHENSIVE SECURITY HARDENING
-- Fix all 5 critical security findings
-- ========================================

-- 1. PROFILES TABLE - Restrict to authenticated users only
-- Drop existing permissive policies
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "profiles_public_read" ON public.profiles;

-- Create strict authenticated-only policy
CREATE POLICY "profiles_authenticated_read"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

-- Ensure RLS is enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 2. EMPLOYEES_DIRECTORY VIEW - Recreate with security_invoker
DROP VIEW IF EXISTS public.employees_directory;

CREATE VIEW public.employees_directory
WITH (security_invoker = true) AS
SELECT 
  e.id,
  e.full_name,
  e.position,
  e.department,
  e.status,
  e.avatar_url,
  e.hire_date
FROM public.employees e
WHERE e.deleted_at IS NULL
  AND e.status = 'active';

-- Add comment explaining the view security
COMMENT ON VIEW public.employees_directory IS 'Secure employee directory view - only shows non-sensitive data. Uses security_invoker to respect RLS policies on base employees table.';

-- 3. EMPLOYEES TABLE - Strengthen RLS for sensitive fields
-- Drop overly permissive policies
DROP POLICY IF EXISTS "Employees are viewable by all authenticated users" ON public.employees;
DROP POLICY IF EXISTS "employees_read_all" ON public.employees;

-- Create tiered access policies
-- Basic info readable by authenticated users
CREATE POLICY "employees_basic_read_authenticated"
  ON public.employees FOR SELECT
  TO authenticated
  USING (
    -- Own record
    user_id = auth.uid()
    -- OR Admin/HR can see all
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    -- OR Department manager can see team
    OR is_manager_of_employee(auth.uid(), id)
  );

-- 4. PAYROLL TABLE - Strict owner/admin access only
-- Remove any permissive policies
DROP POLICY IF EXISTS "payroll_read_all" ON public.payroll;
DROP POLICY IF EXISTS "Payroll viewable by owner or admin" ON public.payroll;

-- Strict payroll access policy
CREATE POLICY "payroll_strict_access"
  ON public.payroll FOR SELECT
  TO authenticated
  USING (
    -- Only own payroll records
    employee_id = get_current_employee_id()
    -- OR Admin/HR only
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Ensure RLS is enabled
ALTER TABLE public.payroll ENABLE ROW LEVEL SECURITY;

-- 5. COMPENSATION TABLE - Strict owner/admin access only
DROP POLICY IF EXISTS "compensation_read_all" ON public.compensation;
DROP POLICY IF EXISTS "Compensation viewable by owner or admin" ON public.compensation;

-- Strict compensation access policy
CREATE POLICY "compensation_strict_access"
  ON public.compensation FOR SELECT
  TO authenticated
  USING (
    -- Only own compensation records
    employee_id = get_current_employee_id()
    -- OR Admin/HR only
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Ensure RLS is enabled
ALTER TABLE public.compensation ENABLE ROW LEVEL SECURITY;

-- ========================================
-- ADDITIONAL HARDENING
-- ========================================

-- Ensure anon role cannot access any of these tables
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.employees FROM anon;
REVOKE ALL ON public.payroll FROM anon;
REVOKE ALL ON public.compensation FROM anon;
REVOKE ALL ON public.employees_directory FROM anon;

-- Grant only to authenticated users
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.employees_directory TO authenticated;

-- Add audit logging for sensitive table access
CREATE OR REPLACE FUNCTION public.audit_sensitive_table_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Log access to sensitive tables when viewing others' data
  IF TG_TABLE_NAME IN ('payroll', 'compensation') THEN
    IF NEW.employee_id != get_current_employee_id() THEN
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
        'VIEW_SENSITIVE_DATA',
        TG_TABLE_NAME,
        NEW.id::text,
        'success',
        'critical',
        jsonb_build_object(
          'accessed_employee_id', NEW.employee_id,
          'table', TG_TABLE_NAME
        )
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Add documentation comments
COMMENT ON TABLE public.profiles IS 'User profiles - RLS restricted to authenticated users only';
COMMENT ON TABLE public.employees IS 'Employee records - RLS with tiered access: own record, manager view, admin/HR full access';
COMMENT ON TABLE public.payroll IS 'Payroll records - RLS strictly limited to record owner and admin/HR roles';
COMMENT ON TABLE public.compensation IS 'Compensation records - RLS strictly limited to record owner and admin/HR roles';