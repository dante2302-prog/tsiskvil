
-- Add RLS policy for department managers to view their department's employees
CREATE POLICY "dept_manager_view_department_employees"
ON public.employees
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.departments d
    WHERE d.manager_id = (
      SELECT e.id FROM public.employees e WHERE e.user_id = auth.uid() LIMIT 1
    )
    AND d.name = employees.department
  )
  AND has_role(auth.uid(), 'department_manager'::app_role)
);
