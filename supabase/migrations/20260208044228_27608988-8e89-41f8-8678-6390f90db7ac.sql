
-- Remove the manager team policy from employees table
-- Managers should use employees_manager_view which excludes sensitive fields
DROP POLICY IF EXISTS "employees_manager_team" ON public.employees;
