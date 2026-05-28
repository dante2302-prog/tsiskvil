-- Create employee_schedules table to link employees with their work schedules
CREATE TABLE IF NOT EXISTS public.employee_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  schedule_id UUID NOT NULL REFERENCES public.work_schedules(id) ON DELETE CASCADE,
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(employee_id, schedule_id, start_date)
);

-- Add RLS policies
ALTER TABLE public.employee_schedules ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view employee schedules
CREATE POLICY "Users can view employee schedules"
  ON public.employee_schedules
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow admins and HR managers to manage employee schedules
CREATE POLICY "Admins and HR can manage employee schedules"
  ON public.employee_schedules
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

-- Add trigger for updated_at
CREATE TRIGGER update_employee_schedules_updated_at
  BEFORE UPDATE ON public.employee_schedules
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for faster lookups
CREATE INDEX idx_employee_schedules_employee_id ON public.employee_schedules(employee_id);
CREATE INDEX idx_employee_schedules_schedule_id ON public.employee_schedules(schedule_id);