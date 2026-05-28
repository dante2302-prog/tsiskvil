-- Add template_id column to work_schedules
ALTER TABLE public.work_schedules 
ADD COLUMN IF NOT EXISTS template_id uuid REFERENCES public.schedule_templates(id) ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_work_schedules_template_id ON public.work_schedules(template_id);

-- Migrate existing data: match schedule_type to first matching template
UPDATE public.work_schedules ws
SET template_id = (
  SELECT st.id 
  FROM public.schedule_templates st 
  WHERE st.schedule_type = ws.schedule_type 
  ORDER BY st.created_at 
  LIMIT 1
)
WHERE ws.template_id IS NULL;