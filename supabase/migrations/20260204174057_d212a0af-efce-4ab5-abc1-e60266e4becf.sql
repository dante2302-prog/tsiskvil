-- Add audit column to sms_logs if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'sms_logs' AND column_name = 'sent_by_user_id') THEN
    ALTER TABLE public.sms_logs ADD COLUMN sent_by_user_id UUID REFERENCES auth.users(id);
  END IF;
END $$;

-- Create sensitive data access audit log table
CREATE TABLE IF NOT EXISTS public.sensitive_data_access_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  accessed_table TEXT NOT NULL,
  accessed_record_id UUID,
  access_type TEXT NOT NULL CHECK (access_type IN ('view', 'update', 'delete', 'export')),
  fields_accessed TEXT[],
  ip_address TEXT,
  user_agent TEXT,
  accessed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on audit log
ALTER TABLE public.sensitive_data_access_log ENABLE ROW LEVEL SECURITY;

-- Only admins can read audit logs
CREATE POLICY "Only admins can read sensitive access logs"
ON public.sensitive_data_access_log FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- System can insert (via service role)
CREATE POLICY "System inserts access logs"
ON public.sensitive_data_access_log FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Create index for fast lookups
CREATE INDEX IF NOT EXISTS idx_sensitive_access_log_user_id 
ON public.sensitive_data_access_log(user_id);

CREATE INDEX IF NOT EXISTS idx_sensitive_access_log_accessed_at 
ON public.sensitive_data_access_log(accessed_at DESC);

-- Create function to log sensitive data access
CREATE OR REPLACE FUNCTION public.log_sensitive_data_access(
  p_table TEXT,
  p_record_id UUID DEFAULT NULL,
  p_access_type TEXT DEFAULT 'view',
  p_fields TEXT[] DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.sensitive_data_access_log (
    user_id,
    accessed_table,
    accessed_record_id,
    access_type,
    fields_accessed
  ) VALUES (
    auth.uid(),
    p_table,
    p_record_id,
    p_access_type,
    p_fields
  );
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.log_sensitive_data_access TO authenticated;

-- Strengthen payroll policy - remove department_manager access
DROP POLICY IF EXISTS "Employees can view own payroll only" ON public.payroll;

CREATE POLICY "Employees view own payroll only"
ON public.payroll FOR SELECT
TO authenticated
USING (
  (employee_id = get_current_employee_id()) 
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Add comment explaining the security model
COMMENT ON TABLE public.payroll IS 'Salary data is highly sensitive. Only employee (own record) or admin/HR can access. No manager access to prevent salary leaks.';

COMMENT ON TABLE public.employees IS 'Contains PII. Use employees_directory view for general access. Direct table access requires RLS validation.';