CREATE OR REPLACE FUNCTION public.get_current_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT id FROM public.employees
  WHERE user_id = auth.uid()
  UNION ALL
  SELECT id FROM public.employees
  WHERE user_id IS NULL
    AND email = (SELECT email FROM auth.users WHERE id = auth.uid())::text
  LIMIT 1;
$$;