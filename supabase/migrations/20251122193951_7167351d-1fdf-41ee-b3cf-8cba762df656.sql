-- Add employee and organization tracking to SMS logs
ALTER TABLE public.sms_logs 
ADD COLUMN IF NOT EXISTS employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS employee_name text,
ADD COLUMN IF NOT EXISTS organization text DEFAULT 'მთავარი ორგანიზაცია';

-- Add index for faster employee lookups
CREATE INDEX IF NOT EXISTS idx_sms_logs_employee_id ON public.sms_logs(employee_id);

COMMENT ON COLUMN public.sms_logs.employee_id IS 'Reference to employee who received the SMS';
COMMENT ON COLUMN public.sms_logs.employee_name IS 'Employee name at the time SMS was sent';
COMMENT ON COLUMN public.sms_logs.organization IS 'Organization name';