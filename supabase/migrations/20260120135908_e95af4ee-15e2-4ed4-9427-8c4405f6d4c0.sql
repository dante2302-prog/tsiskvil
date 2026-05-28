-- Fix the permissive INSERT policy - restrict to authenticated users only
DROP POLICY IF EXISTS "Service role can insert location alerts" ON public.location_alerts;

CREATE POLICY "Authenticated users can insert location alerts" 
ON public.location_alerts 
FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);