-- Create security definer function to get current user's employee_id
CREATE OR REPLACE FUNCTION public.get_current_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())::text LIMIT 1;
$$;

-- Update contracts RLS policy
DROP POLICY IF EXISTS "Employees can view their own contracts" ON contracts;
CREATE POLICY "Employees can view their own contracts"
ON contracts
FOR SELECT
USING (
  employee_id = get_current_employee_id() 
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Update documents RLS policy
DROP POLICY IF EXISTS "Users can view their own documents or all if admin/hr" ON documents;
CREATE POLICY "Users can view their own documents or all if admin/hr"
ON documents
FOR SELECT
USING (
  uploaded_by = auth.uid() 
  OR employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Update document_signatures RLS policies
DROP POLICY IF EXISTS "Users can create their own signatures" ON document_signatures;
CREATE POLICY "Users can create their own signatures"
ON document_signatures
FOR INSERT
WITH CHECK (employee_id = get_current_employee_id());

DROP POLICY IF EXISTS "Users can view their own signatures" ON document_signatures;
CREATE POLICY "Users can view their own signatures"
ON document_signatures
FOR SELECT
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Update payroll RLS policy
DROP POLICY IF EXISTS "Employees can view their own payroll" ON payroll;
CREATE POLICY "Employees can view their own payroll"
ON payroll
FOR SELECT
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Update payroll_details RLS policy
DROP POLICY IF EXISTS "Employees can view their own payroll details" ON payroll_details;
CREATE POLICY "Employees can view their own payroll details"
ON payroll_details
FOR SELECT
USING (
  payroll_id IN (SELECT id FROM payroll WHERE employee_id = get_current_employee_id())
  OR has_role(auth.uid(), 'admin'::app_role) 
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);