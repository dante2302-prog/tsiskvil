-- Add new columns to attendance table for break times and lateness comment
ALTER TABLE public.attendance 
ADD COLUMN IF NOT EXISTS break_start TIME,
ADD COLUMN IF NOT EXISTS break_end TIME,
ADD COLUMN IF NOT EXISTS lateness_comment TEXT;

-- Add comment to explain the new columns
COMMENT ON COLUMN public.attendance.break_start IS 'Start time of employee break';
COMMENT ON COLUMN public.attendance.break_end IS 'End time of employee break';
COMMENT ON COLUMN public.attendance.lateness_comment IS 'Comment explaining reason for lateness';