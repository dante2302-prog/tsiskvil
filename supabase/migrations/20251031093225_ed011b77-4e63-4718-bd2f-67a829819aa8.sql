-- Fix INSERT policy for chat_rooms
-- The issue is that when creating a room, there are no participants yet
-- So we can't use is_user_in_room() for INSERT
DROP POLICY IF EXISTS "Authenticated users can create rooms" ON public.chat_rooms;

CREATE POLICY "Authenticated users can create rooms"
  ON public.chat_rooms FOR INSERT
  WITH CHECK (auth.uid() = created_by);