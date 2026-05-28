-- Add new fields to employees table for personal information tracking
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS is_minor boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS has_disability boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS is_intern boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS is_pregnant boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS secondary_manager_id uuid REFERENCES public.employees(id);

-- Add comment to explain the secondary_manager_id field
COMMENT ON COLUMN public.employees.secondary_manager_id IS 'Optional second manager for the employee';
COMMENT ON COLUMN public.employees.is_minor IS 'Indicates if employee is a minor (under 18)';
COMMENT ON COLUMN public.employees.has_disability IS 'Indicates if employee has disability status';
COMMENT ON COLUMN public.employees.is_intern IS 'Indicates if employee is an intern';
COMMENT ON COLUMN public.employees.is_pregnant IS 'Indicates if employee is pregnant';