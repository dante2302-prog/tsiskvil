
-- Recreate employees_directory with security_invoker to enforce RLS
DROP VIEW IF EXISTS public.employees_directory;

CREATE VIEW public.employees_directory WITH (security_invoker = on) AS
SELECT id, full_name, last_name, email, "position", department, status, avatar_url, hire_date
FROM employees;

-- Revoke anonymous access
REVOKE ALL ON public.employees_directory FROM anon;

-- Grant access only to authenticated users
GRANT SELECT ON public.employees_directory TO authenticated;
