-- 1. Secure employees_public_directory: restrict to authenticated only
DROP VIEW IF EXISTS public.employees_public_directory;
CREATE VIEW public.employees_public_directory WITH (security_invoker = on) AS
  SELECT id, full_name, last_name, position, department, status, avatar_url, hire_date, employee_number, gender
  FROM employees
  WHERE deleted_at IS NULL AND status = 'active';

REVOKE ALL ON public.employees_public_directory FROM anon;
GRANT SELECT ON public.employees_public_directory TO authenticated;

-- 2. Secure leave_requests_manager_view: ensure authenticated only
REVOKE ALL ON public.leave_requests_manager_view FROM anon;
GRANT SELECT ON public.leave_requests_manager_view TO authenticated;