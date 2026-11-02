ALTER TABLE public.employee_groups ADD COLUMN IF NOT EXISTS department_name text;
COMMENT ON COLUMN public.employee_groups.department_name IS 'Optional department this group was created from; scopes the members list by default';
UPDATE public.employee_groups g SET department_name = d.name FROM public.departments d WHERE d.name = g.name AND g.department_name IS NULL;