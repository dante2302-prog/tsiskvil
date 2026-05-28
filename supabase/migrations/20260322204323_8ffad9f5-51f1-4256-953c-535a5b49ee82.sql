
-- Create a SECURITY DEFINER function to get employee's original protected fields
CREATE OR REPLACE FUNCTION public.get_employee_protected_fields(p_employee_id uuid)
RETURNS TABLE(
  salary numeric,
  hourly_rate numeric,
  status text,
  department text,
  "position" text,
  bank_account_number text,
  personal_id text,
  hire_date date,
  employee_number text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.salary, e.hourly_rate, e.status, e.department, e."position",
         e.bank_account_number, e.personal_id, e.hire_date, e.employee_number
  FROM employees e
  WHERE e.id = p_employee_id
  LIMIT 1;
$$;

-- Drop the problematic policy
DROP POLICY IF EXISTS employees_update_own_basic ON employees;

-- Recreate using SECURITY DEFINER function to avoid infinite recursion
CREATE POLICY employees_update_own_basic ON employees
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND salary IS NOT DISTINCT FROM (SELECT gpf.salary FROM public.get_employee_protected_fields(id) gpf)
    AND hourly_rate IS NOT DISTINCT FROM (SELECT gpf.hourly_rate FROM public.get_employee_protected_fields(id) gpf)
    AND status IS NOT DISTINCT FROM (SELECT gpf.status FROM public.get_employee_protected_fields(id) gpf)
    AND department IS NOT DISTINCT FROM (SELECT gpf.department FROM public.get_employee_protected_fields(id) gpf)
    AND "position" IS NOT DISTINCT FROM (SELECT gpf."position" FROM public.get_employee_protected_fields(id) gpf)
    AND bank_account_number IS NOT DISTINCT FROM (SELECT gpf.bank_account_number FROM public.get_employee_protected_fields(id) gpf)
    AND personal_id IS NOT DISTINCT FROM (SELECT gpf.personal_id FROM public.get_employee_protected_fields(id) gpf)
    AND hire_date IS NOT DISTINCT FROM (SELECT gpf.hire_date FROM public.get_employee_protected_fields(id) gpf)
    AND employee_number IS NOT DISTINCT FROM (SELECT gpf.employee_number FROM public.get_employee_protected_fields(id) gpf)
  );
