
-- Fix employees self-update policy - restrict sensitive columns
DROP POLICY IF EXISTS "employees_update_own_basic" ON public.employees;
CREATE POLICY "employees_update_own_basic"
  ON public.employees FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND salary IS NOT DISTINCT FROM (SELECT e.salary FROM public.employees e WHERE e.id = employees.id)
    AND hourly_rate IS NOT DISTINCT FROM (SELECT e.hourly_rate FROM public.employees e WHERE e.id = employees.id)
    AND status IS NOT DISTINCT FROM (SELECT e.status FROM public.employees e WHERE e.id = employees.id)
    AND department IS NOT DISTINCT FROM (SELECT e.department FROM public.employees e WHERE e.id = employees.id)
    AND position IS NOT DISTINCT FROM (SELECT e.position FROM public.employees e WHERE e.id = employees.id)
    AND bank_account_number IS NOT DISTINCT FROM (SELECT e.bank_account_number FROM public.employees e WHERE e.id = employees.id)
    AND personal_id IS NOT DISTINCT FROM (SELECT e.personal_id FROM public.employees e WHERE e.id = employees.id)
    AND hire_date IS NOT DISTINCT FROM (SELECT e.hire_date FROM public.employees e WHERE e.id = employees.id)
    AND employee_number IS NOT DISTINCT FROM (SELECT e.employee_number FROM public.employees e WHERE e.id = employees.id)
  );
