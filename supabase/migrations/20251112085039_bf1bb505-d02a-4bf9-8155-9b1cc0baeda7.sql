-- Add constraint to prevent duplicate active work schedules for the same employee and date range
-- First, create a function to check for overlapping schedules
CREATE OR REPLACE FUNCTION public.check_overlapping_schedules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Check if there's an existing active schedule that overlaps with the new one
  IF EXISTS (
    SELECT 1 
    FROM public.work_schedules 
    WHERE employee_id = NEW.employee_id 
      AND id != COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND effective_from <= COALESCE(NEW.effective_to, '9999-12-31'::date)
      AND COALESCE(effective_to, '9999-12-31'::date) >= NEW.effective_from
  ) THEN
    RAISE EXCEPTION 'თანამშრომელს უკვე აქვს აქტიური გრაფიკი ამ თარიღებისთვის';
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to validate before insert or update
DROP TRIGGER IF EXISTS validate_work_schedule_overlap ON public.work_schedules;
CREATE TRIGGER validate_work_schedule_overlap
  BEFORE INSERT OR UPDATE ON public.work_schedules
  FOR EACH ROW
  EXECUTE FUNCTION public.check_overlapping_schedules();