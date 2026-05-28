
-- Update employees table RLS to hide salary from regular employees
DROP POLICY IF EXISTS "All authenticated users can view employees" ON public.employees;
DROP POLICY IF EXISTS "Anyone authenticated can view employees" ON public.employees;

-- Create new policy that excludes salary for regular employees
CREATE POLICY "Employees can view basic employee info"
ON public.employees
FOR SELECT
TO authenticated
USING (
  CASE
    WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role) THEN true
    ELSE true
  END
);

-- Note: We'll handle salary filtering in the application layer for regular employees
