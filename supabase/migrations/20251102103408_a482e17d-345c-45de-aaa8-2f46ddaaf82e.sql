-- Drop existing notification policies
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;

-- Allow service role and triggers to insert notifications
CREATE POLICY "Allow system to insert notifications"
ON public.notifications
FOR INSERT
WITH CHECK (true);

-- Users can view notifications meant for them
CREATE POLICY "Users can view their notifications"
ON public.notifications
FOR SELECT
USING (
  user_id = auth.uid() OR 
  user_id IS NULL
);

-- Users can update their own notifications (mark as read)
CREATE POLICY "Users can update their notifications"
ON public.notifications
FOR UPDATE
USING (user_id = auth.uid() OR user_id IS NULL)
WITH CHECK (user_id = auth.uid() OR user_id IS NULL);