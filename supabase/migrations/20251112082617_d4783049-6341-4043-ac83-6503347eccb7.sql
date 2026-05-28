-- Create schedule_templates table for reusable schedule definitions
CREATE TABLE IF NOT EXISTS public.schedule_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('fixed', 'shift')),
  start_time TIME,
  end_time TIME,
  break_duration INTEGER DEFAULT 0,
  no_break BOOLEAN DEFAULT false,
  weekly_hours NUMERIC DEFAULT 40,
  work_days TEXT[] DEFAULT ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  is_default BOOLEAN DEFAULT false
);

-- Add RLS
ALTER TABLE public.schedule_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view schedule templates"
  ON public.schedule_templates FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and HR can manage schedule templates"
  ON public.schedule_templates FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role IN ('admin', 'hr_manager')
    )
  );

-- Add trigger
CREATE TRIGGER update_schedule_templates_updated_at
  BEFORE UPDATE ON public.schedule_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create default schedule template
INSERT INTO public.schedule_templates (
  name,
  schedule_type,
  start_time,
  end_time,
  break_duration,
  no_break,
  weekly_hours,
  work_days,
  is_default
) VALUES (
  'სტანდარტული გრაფიკი (40 საათი)',
  'fixed',
  '09:00',
  '18:00',
  60,
  false,
  40,
  ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'],
  true
) ON CONFLICT DO NOTHING;

-- Update employee_schedules to reference schedule_templates instead
ALTER TABLE public.employee_schedules 
  DROP CONSTRAINT IF EXISTS employee_schedules_schedule_id_fkey,
  ADD COLUMN IF NOT EXISTS template_id UUID REFERENCES public.schedule_templates(id) ON DELETE CASCADE;

-- Create index
CREATE INDEX IF NOT EXISTS idx_employee_schedules_template_id ON public.employee_schedules(template_id);