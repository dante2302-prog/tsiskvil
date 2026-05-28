
-- Fix RLS policy for login_history - replace true with proper check
DROP POLICY IF EXISTS "System can insert login history" ON public.login_history;

-- Only authenticated users can insert their own login history
CREATE POLICY "Users can insert own login history"
ON public.login_history
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());
