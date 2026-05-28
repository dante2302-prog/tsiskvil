-- Add schedule category field to schedule_templates
ALTER TABLE public.schedule_templates 
ADD COLUMN IF NOT EXISTS schedule_category text DEFAULT 'full';

-- Add comment for clarity
COMMENT ON COLUMN public.schedule_templates.schedule_category IS 'Schedule category: full, part_time, shifts, flexible';