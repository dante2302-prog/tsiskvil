-- Add work_schedule_id column to employees table
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS work_schedule_id UUID REFERENCES public.schedule_templates(id);