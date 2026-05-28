-- Drop existing problematic policies
DROP POLICY IF EXISTS "Users can view participants in their rooms" ON public.chat_participants;
DROP POLICY IF EXISTS "Users can view rooms they participate in" ON public.chat_rooms;
DROP POLICY IF EXISTS "Users can view messages in their rooms" ON public.chat_messages;

-- Create security definer function to check if user is in a room
CREATE OR REPLACE FUNCTION public.is_user_in_room(_user_id uuid, _room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.chat_participants
    WHERE user_id = _user_id
      AND room_id = _room_id
  );
$$;

-- Recreate policies using the security definer function
CREATE POLICY "Users can view participants in their rooms"
  ON public.chat_participants FOR SELECT
  USING (is_user_in_room(auth.uid(), room_id));

CREATE POLICY "Users can view rooms they participate in"
  ON public.chat_rooms FOR SELECT
  USING (is_user_in_room(auth.uid(), id));

CREATE POLICY "Users can view messages in their rooms"
  ON public.chat_messages FOR SELECT
  USING (is_user_in_room(auth.uid(), room_id));