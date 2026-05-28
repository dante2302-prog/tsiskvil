-- Fix user_presence table: Only authenticated users can see presence data
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Users can view all presence" ON public.user_presence;

-- Create a new policy that requires authentication to view presence
CREATE POLICY "Authenticated users can view presence" 
ON public.user_presence 
FOR SELECT 
USING (auth.uid() IS NOT NULL);

-- Fix announcements table: Only authenticated users can view announcements
-- Drop the existing policy that allows public access
DROP POLICY IF EXISTS "Anyone can view published announcements" ON public.announcements;

-- Create a new policy that requires authentication to view announcements
CREATE POLICY "Authenticated users can view published announcements" 
ON public.announcements 
FOR SELECT 
USING (
  auth.uid() IS NOT NULL AND (
    published = true 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  )
);