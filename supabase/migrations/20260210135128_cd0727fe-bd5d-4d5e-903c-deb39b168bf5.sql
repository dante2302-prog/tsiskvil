-- Fix contracts table: change policies from public to authenticated role
DROP POLICY IF EXISTS "Admins and HR can manage contracts" ON public.contracts;
DROP POLICY IF EXISTS "Employees can view their own contracts" ON public.contracts;

CREATE POLICY "contracts_admin_hr_manage" ON public.contracts
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "contracts_own_view" ON public.contracts
FOR SELECT TO authenticated
USING (
  employee_id = get_current_employee_id()
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Revoke anon access explicitly
REVOKE ALL ON public.contracts FROM anon;