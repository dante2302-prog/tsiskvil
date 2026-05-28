-- Drop the overly permissive policy that allows anyone (even unauthenticated) to view companies
DROP POLICY IF EXISTS "Anyone can view active company" ON public.companies;

-- Create a new policy that only allows authenticated users to view active companies
CREATE POLICY "Authenticated users can view active companies"
ON public.companies
FOR SELECT
USING (auth.uid() IS NOT NULL AND is_active = true);