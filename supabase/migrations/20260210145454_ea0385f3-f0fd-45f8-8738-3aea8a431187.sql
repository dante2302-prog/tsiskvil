
-- Drop the problematic policy with self-referencing subquery
DROP POLICY IF EXISTS "dept_manager_view_department_employees" ON public.employees;

-- Recreate using the existing SECURITY DEFINER function to avoid recursive RLS
CREATE POLICY "dept_manager_view_department_employees"
ON public.employees
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'department_manager'::app_role)
  AND EXISTS (
    SELECT 1 FROM public.departments d
    WHERE d.manager_id = public.get_current_employee_id()
      AND d.name = employees.department
  )
);
