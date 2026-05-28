-- Add work_location field to schedule_templates to support hybrid schedules
ALTER TABLE public.schedule_templates 
ADD COLUMN IF NOT EXISTS work_days_location jsonb DEFAULT '{}';

COMMENT ON COLUMN public.schedule_templates.work_days_location IS 'Stores work location for each day: {"monday": "office", "tuesday": "remote", ...}';
