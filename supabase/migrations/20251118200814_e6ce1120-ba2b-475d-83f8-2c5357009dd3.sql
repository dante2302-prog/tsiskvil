
-- Ensure notifications table has proper RLS policies
DROP POLICY IF EXISTS "Users can view their notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can view public notifications" ON public.notifications;

-- Create comprehensive notification viewing policy
CREATE POLICY "Users can view their notifications and public ones"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  (user_id = auth.uid()) OR 
  (user_id IS NULL)
);

-- Allow users to update their own notifications (for marking as read)
DROP POLICY IF EXISTS "Users can update their notifications" ON public.notifications;

CREATE POLICY "Users can update their own notifications"
ON public.notifications
FOR UPDATE
TO authenticated
USING (user_id = auth.uid() OR user_id IS NULL)
WITH CHECK (user_id = auth.uid() OR user_id IS NULL);
