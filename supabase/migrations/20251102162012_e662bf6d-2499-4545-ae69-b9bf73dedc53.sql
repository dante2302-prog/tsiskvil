-- Create feedback type enum
CREATE TYPE public.feedback_type AS ENUM ('complaint', 'concern', 'idea');

-- Create feedback status enum
CREATE TYPE public.feedback_status AS ENUM ('pending', 'in_review', 'resolved', 'dismissed');

-- Create employee feedback table
CREATE TABLE public.employee_feedback (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID REFERENCES public.employees(id),
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  type public.feedback_type NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status public.feedback_status NOT NULL DEFAULT 'pending',
  ai_recommendation TEXT,
  manager_notes TEXT,
  hr_notes TEXT,
  reviewed_by UUID,
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.employee_feedback ENABLE ROW LEVEL SECURITY;

-- Create indexes
CREATE INDEX idx_employee_feedback_employee_id ON public.employee_feedback(employee_id);
CREATE INDEX idx_employee_feedback_status ON public.employee_feedback(status);
CREATE INDEX idx_employee_feedback_type ON public.employee_feedback(type);

-- RLS Policies
-- Employees can create feedback
CREATE POLICY "Employees can create feedback"
  ON public.employee_feedback
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Employees can view their own non-anonymous feedback
CREATE POLICY "Employees can view their own feedback"
  ON public.employee_feedback
  FOR SELECT
  TO authenticated
  USING (
    (NOT is_anonymous AND employee_id = get_current_employee_id())
    OR has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'hr_manager')
    OR is_manager_of_employee(auth.uid(), employee_id)
  );

-- HR and admins can update feedback
CREATE POLICY "HR and admins can update feedback"
  ON public.employee_feedback
  FOR UPDATE
  TO authenticated
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'hr_manager')
    OR is_manager_of_employee(auth.uid(), employee_id)
  );

-- Trigger for updated_at
CREATE TRIGGER update_employee_feedback_updated_at
  BEFORE UPDATE ON public.employee_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();