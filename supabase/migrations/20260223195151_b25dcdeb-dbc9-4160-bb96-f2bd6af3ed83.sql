-- Add AI auto-resolve fields to support_tickets
ALTER TABLE public.support_tickets 
ADD COLUMN IF NOT EXISTS ai_diagnosis text,
ADD COLUMN IF NOT EXISTS ai_resolved boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS ai_actions_taken jsonb;