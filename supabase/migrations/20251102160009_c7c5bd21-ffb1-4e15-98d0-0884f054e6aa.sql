-- Create disciplinary_actions table
CREATE TABLE IF NOT EXISTS public.disciplinary_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('verbal_warning', 'written_warning', 'suspension', 'termination', 'other')),
  reason TEXT NOT NULL,
  description TEXT,
  issued_by UUID REFERENCES public.employees(id),
  issued_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'appealed')),
  severity TEXT NOT NULL DEFAULT 'low' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  follow_up_date DATE,
  follow_up_notes TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.disciplinary_actions ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Admins and HR can manage disciplinary actions"
  ON public.disciplinary_actions
  FOR ALL
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Employees can view their own disciplinary actions"
  ON public.disciplinary_actions
  FOR SELECT
  USING (
    employee_id = get_current_employee_id() OR 
    has_role(auth.uid(), 'admin') OR 
    has_role(auth.uid(), 'hr_manager')
  );

-- Trigger for updated_at
CREATE TRIGGER update_disciplinary_actions_updated_at
  BEFORE UPDATE ON public.disciplinary_actions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index
CREATE INDEX idx_disciplinary_actions_employee ON public.disciplinary_actions(employee_id);
CREATE INDEX idx_disciplinary_actions_status ON public.disciplinary_actions(status);
CREATE INDEX idx_disciplinary_actions_date ON public.disciplinary_actions(issued_date DESC);