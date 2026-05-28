-- Add custom_fields column to leave_requests table
ALTER TABLE public.leave_requests
ADD COLUMN IF NOT EXISTS custom_fields JSONB DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.leave_requests.custom_fields IS 'Custom fields for leave requests stored as array of {label: string, value: string}';