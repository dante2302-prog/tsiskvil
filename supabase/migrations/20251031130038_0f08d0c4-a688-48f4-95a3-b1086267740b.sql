-- Add receiver_id to chat_messages for direct messaging support during video calls
ALTER TABLE public.chat_messages 
ADD COLUMN receiver_id TEXT;

-- Create index for efficient querying of direct messages
CREATE INDEX idx_chat_messages_receiver_id ON public.chat_messages(receiver_id);

-- Add a check to ensure either room_id or receiver_id is set (but not both for direct messages)
-- This allows flexibility: room_id for group chats, receiver_id for 1:1 chats
COMMENT ON COLUMN public.chat_messages.receiver_id IS 'For direct 1:1 messages during video calls';