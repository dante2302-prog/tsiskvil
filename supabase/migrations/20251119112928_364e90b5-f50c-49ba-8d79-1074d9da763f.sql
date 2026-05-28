-- Remove the check constraint that limits schedule_type to predefined values
ALTER TABLE public.schedule_templates 
DROP CONSTRAINT IF EXISTS schedule_templates_schedule_type_check;

-- Add a more flexible constraint that just ensures the field is not empty
ALTER TABLE public.schedule_templates
ADD CONSTRAINT schedule_templates_schedule_type_not_empty 
CHECK (length(trim(schedule_type)) > 0);