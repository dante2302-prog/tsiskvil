-- Fix SELECT policy to allow creators to read newly created rooms (required for return=representation)
DROP POLICY IF EXISTS "Users can view rooms they participate in" ON public.chat_rooms;

CREATE POLICY "Users can view rooms they participate in or created"
  ON public.chat_rooms FOR SELECT
  TO authenticated
  USING (
    is_user_in_room(auth.uid(), id) OR auth.uid() = created_by
  );