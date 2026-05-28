
CREATE OR REPLACE FUNCTION public.get_employee_directory()
RETURNS TABLE(emp_id uuid, emp_full_name text, emp_position text, emp_department text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT e.id, e.full_name, e.position, e.department
  FROM public.employees e
  WHERE e.status = 'active';
$$;

GRANT EXECUTE ON FUNCTION public.get_employee_directory() TO authenticated;
