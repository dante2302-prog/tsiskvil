-- Fix the permissive RLS policy for encryption_access_log
DROP POLICY IF EXISTS "System can insert encryption access logs" ON public.encryption_access_log;

-- Only authenticated users can log their own access
CREATE POLICY "Users can log their own encryption access"
  ON public.encryption_access_log
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);