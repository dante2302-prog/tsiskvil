-- Add break time range columns to schedule_templates
ALTER TABLE public.schedule_templates
ADD COLUMN break_start_time TEXT,
ADD COLUMN break_end_time TEXT;