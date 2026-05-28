-- Create service_trips table for personal trips
CREATE TABLE IF NOT EXISTS public.service_trips (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  manager_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  destination TEXT NOT NULL,
  purpose TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approved_at TIMESTAMP WITH TIME ZONE,
  rejection_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.service_trips ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own trips"
  ON public.service_trips FOR SELECT
  USING (
    employee_id IN (
      SELECT id FROM public.employees WHERE user_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_id = auth.uid() 
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Users can create their own trips"
  ON public.service_trips FOR INSERT
  WITH CHECK (
    employee_id IN (
      SELECT id FROM public.employees WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Admins and HR managers can update trips"
  ON public.service_trips FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_id = auth.uid() 
      AND role IN ('admin', 'hr_manager')
    )
  );

CREATE POLICY "Admins and HR managers can delete trips"
  ON public.service_trips FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_id = auth.uid() 
      AND role IN ('admin', 'hr_manager')
    )
  );

-- Create indexes
CREATE INDEX idx_service_trips_employee_id ON public.service_trips(employee_id);
CREATE INDEX idx_service_trips_status ON public.service_trips(status);
CREATE INDEX idx_service_trips_created_at ON public.service_trips(created_at);

-- Add update trigger
CREATE TRIGGER update_service_trips_updated_at
  BEFORE UPDATE ON public.service_trips
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();