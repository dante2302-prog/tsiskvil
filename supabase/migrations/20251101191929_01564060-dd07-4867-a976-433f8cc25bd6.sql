-- Fix employees RLS policies to allow proper viewing
DROP POLICY IF EXISTS "All authenticated users can view employees" ON public.employees;
DROP POLICY IF EXISTS "Anyone can view active employees" ON public.employees;

-- Allow all authenticated users to view employees
CREATE POLICY "All authenticated users can view employees" 
ON public.employees
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Keep existing admin/HR policies for managing employees
-- The "Admins and HR can manage employees" policy should already exist