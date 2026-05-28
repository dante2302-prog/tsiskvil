-- Add support for file attachments in chat
ALTER TABLE chat_messages
ADD COLUMN IF NOT EXISTS file_url text,
ADD COLUMN IF NOT EXISTS file_name text,
ADD COLUMN IF NOT EXISTS file_type text,
ADD COLUMN IF NOT EXISTS file_size integer;

-- Add support for group video calls
CREATE TABLE IF NOT EXISTS public.video_call_participants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  call_id UUID NOT NULL REFERENCES public.video_calls(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  left_at TIMESTAMP WITH TIME ZONE,
  is_host BOOLEAN NOT NULL DEFAULT false,
  is_recording BOOLEAN NOT NULL DEFAULT false
);

-- Enable RLS
ALTER TABLE public.video_call_participants ENABLE ROW LEVEL SECURITY;

-- Policies for video_call_participants
CREATE POLICY "Users can view participants in their calls"
  ON public.video_call_participants FOR SELECT
  TO authenticated
  USING (
    call_id IN (
      SELECT id FROM public.video_calls WHERE room_id IN (
        SELECT room_id FROM public.chat_participants WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can join calls"
  ON public.video_call_participants FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own participation"
  ON public.video_call_participants FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.video_call_participants;

-- Create recording table
CREATE TABLE IF NOT EXISTS public.call_recordings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  call_id UUID NOT NULL REFERENCES public.video_calls(id) ON DELETE CASCADE,
  started_by UUID NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ended_at TIMESTAMP WITH TIME ZONE,
  file_url TEXT,
  file_size INTEGER,
  duration INTEGER,
  status TEXT NOT NULL DEFAULT 'recording'
);

-- Enable RLS
ALTER TABLE public.call_recordings ENABLE ROW LEVEL SECURITY;

-- Policies for call_recordings
CREATE POLICY "Users can view recordings from their calls"
  ON public.call_recordings FOR SELECT
  TO authenticated
  USING (
    call_id IN (
      SELECT id FROM public.video_calls WHERE room_id IN (
        SELECT room_id FROM public.chat_participants WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Users can create recordings"
  ON public.call_recordings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = started_by);

CREATE POLICY "Recording creators can update their recordings"
  ON public.call_recordings FOR UPDATE
  TO authenticated
  USING (auth.uid() = started_by);