-- Make schedule_type column nullable
ALTER TABLE public.schedule_templates 
ALTER COLUMN schedule_type DROP NOT NULL;