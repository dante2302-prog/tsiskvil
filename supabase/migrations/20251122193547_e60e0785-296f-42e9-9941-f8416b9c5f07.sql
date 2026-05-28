-- Add fields to attendance table for lateness justification
ALTER TABLE public.attendance 
ADD COLUMN IF NOT EXISTS lateness_justified boolean DEFAULT NULL,
ADD COLUMN IF NOT EXISTS justified_by uuid REFERENCES auth.users(id) DEFAULT NULL,
ADD COLUMN IF NOT EXISTS justified_at timestamp with time zone DEFAULT NULL,
ADD COLUMN IF NOT EXISTS justification_note text DEFAULT NULL;

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_attendance_lateness_justified ON public.attendance(lateness_justified);

COMMENT ON COLUMN public.attendance.lateness_justified IS 'Whether the lateness is excused (true) or unexcused (false), NULL if not yet reviewed';
COMMENT ON COLUMN public.attendance.justified_by IS 'Manager/HR who justified the lateness';
COMMENT ON COLUMN public.attendance.justified_at IS 'When the lateness was justified';
COMMENT ON COLUMN public.attendance.justification_note IS 'Manager note about the justification';