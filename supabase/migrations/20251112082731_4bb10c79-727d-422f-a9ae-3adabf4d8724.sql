-- Remove old schedule_id column and make template_id required
ALTER TABLE public.employee_schedules 
  DROP COLUMN IF EXISTS schedule_id,
  ALTER COLUMN template_id SET NOT NULL;