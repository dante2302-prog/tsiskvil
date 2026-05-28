-- Create lateness_records table
CREATE TABLE public.lateness_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  scheduled_time TIME NOT NULL,
  actual_time TIME NOT NULL,
  minutes_late INTEGER NOT NULL CHECK (minutes_late >= 0),
  reason TEXT,
  approved_by UUID REFERENCES employees(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.lateness_records ENABLE ROW LEVEL SECURITY;

-- Create policies with unique names
CREATE POLICY "lateness_select_policy"
ON public.lateness_records
FOR SELECT
USING (true);

CREATE POLICY "lateness_insert_policy"
ON public.lateness_records
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role IN ('admin', 'hr_manager')
  )
);

CREATE POLICY "lateness_update_policy"
ON public.lateness_records
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role IN ('admin', 'hr_manager')
  )
);

CREATE POLICY "lateness_delete_policy"
ON public.lateness_records
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role IN ('admin', 'hr_manager')
  )
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_lateness_records_updated_at
BEFORE UPDATE ON public.lateness_records
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_lateness_records_employee_id ON public.lateness_records(employee_id);
CREATE INDEX idx_lateness_records_date ON public.lateness_records(date);
CREATE INDEX idx_lateness_records_approved_by ON public.lateness_records(approved_by);