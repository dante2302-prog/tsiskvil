-- Allow employees to insert new employee records
CREATE POLICY "Employees can add new employees"
ON public.employees
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);