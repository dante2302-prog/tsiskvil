-- Fix overtime_requests RLS policies for proper INSERT
DROP POLICY IF EXISTS "Users can create their own overtime requests" ON public.overtime_requests;

CREATE POLICY "Users can create their own overtime requests"
ON public.overtime_requests
FOR INSERT
TO public
WITH CHECK (
  auth.uid() = user_id
);