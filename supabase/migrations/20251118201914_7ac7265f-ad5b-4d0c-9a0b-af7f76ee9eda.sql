-- Create recognitions table
CREATE TABLE IF NOT EXISTS public.recognitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  recognizer_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  points_awarded INTEGER NOT NULL DEFAULT 10,
  is_public BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.recognitions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Anyone can view public recognitions"
ON public.recognitions
FOR SELECT
TO authenticated
USING (is_public = true OR status = 'approved');

CREATE POLICY "Authenticated users can create recognitions"
ON public.recognitions
FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Users can update their own recognitions"
ON public.recognitions
FOR UPDATE
TO authenticated
USING (recognizer_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete their own recognitions"
ON public.recognitions
FOR DELETE
TO authenticated
USING (recognizer_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid()));

-- Create employee_points table for tracking points
CREATE TABLE IF NOT EXISTS public.employee_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL UNIQUE REFERENCES public.employees(id) ON DELETE CASCADE,
  points_available INTEGER NOT NULL DEFAULT 100,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  points_received INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on employee_points
ALTER TABLE public.employee_points ENABLE ROW LEVEL SECURITY;

-- Policies for employee_points
CREATE POLICY "Users can view their own points"
ON public.employee_points
FOR SELECT
TO authenticated
USING (employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid()));

CREATE POLICY "Users can update their own points"
ON public.employee_points
FOR UPDATE
TO authenticated
USING (employee_id IN (SELECT id FROM public.employees WHERE user_id = auth.uid()));

-- Create indexes
CREATE INDEX idx_recognitions_recipient ON public.recognitions(recipient_id);
CREATE INDEX idx_recognitions_recognizer ON public.recognitions(recognizer_id);
CREATE INDEX idx_recognitions_created_at ON public.recognitions(created_at DESC);
CREATE INDEX idx_employee_points_employee ON public.employee_points(employee_id);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_recognitions_updated_at
  BEFORE UPDATE ON public.recognitions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_employee_points_updated_at
  BEFORE UPDATE ON public.employee_points
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();