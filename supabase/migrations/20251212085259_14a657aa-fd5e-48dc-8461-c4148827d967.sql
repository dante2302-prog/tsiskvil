-- Add custom work time fields to employees table
ALTER TABLE public.employees 
ADD COLUMN IF NOT EXISTS custom_start_time time without time zone,
ADD COLUMN IF NOT EXISTS custom_end_time time without time zone;

-- Add comment for the new columns
COMMENT ON COLUMN public.employees.custom_start_time IS 'Custom work start time for this employee (overrides schedule template)';
COMMENT ON COLUMN public.employees.custom_end_time IS 'Custom work end time for this employee (overrides schedule template)';