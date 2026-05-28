-- Create work_time_form_generations table
CREATE TABLE public.work_time_form_generations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK (year BETWEEN 2000 AND 2100),
  form_type TEXT NOT NULL DEFAULT 'N1',
  file_url TEXT,
  generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  sent_at TIMESTAMP WITH TIME ZONE,
  sent_via TEXT,
  status TEXT NOT NULL DEFAULT 'generated' CHECK (status IN ('generated', 'sent', 'confirmed')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(employee_id, month, year, form_type)
);

-- Enable RLS
ALTER TABLE public.work_time_form_generations ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Admins and HR can view all form generations"
  ON public.work_time_form_generations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Admins and HR can insert form generations"
  ON public.work_time_form_generations
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Admins and HR can update form generations"
  ON public.work_time_form_generations
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Admins and HR can delete form generations"
  ON public.work_time_form_generations
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid()
      AND role IN ('admin', 'hr_manager')
    )
  );

-- Create trigger for updated_at
CREATE TRIGGER update_work_time_form_generations_updated_at
  BEFORE UPDATE ON public.work_time_form_generations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();