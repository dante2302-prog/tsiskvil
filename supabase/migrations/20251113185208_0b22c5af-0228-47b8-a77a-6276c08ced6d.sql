
-- შევქმნათ compensation ცხრილი
CREATE TABLE IF NOT EXISTS public.compensation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'bonus',
  amount NUMERIC NOT NULL,
  bonus_type TEXT,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_date DATE,
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  CONSTRAINT compensation_type_check CHECK (type IN ('bonus', 'compensation', 'allowance')),
  CONSTRAINT compensation_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT compensation_amount_check CHECK (amount > 0)
);

-- Enable RLS
ALTER TABLE public.compensation ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins and HR can manage all compensations"
  ON public.compensation
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Employees can view their own compensations"
  ON public.compensation
  FOR SELECT
  USING (
    employee_id = get_current_employee_id() OR
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Trigger for updated_at
CREATE TRIGGER update_compensation_updated_at
  BEFORE UPDATE ON public.compensation
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for performance
CREATE INDEX idx_compensation_employee_id ON public.compensation(employee_id);
CREATE INDEX idx_compensation_status ON public.compensation(status);
CREATE INDEX idx_compensation_created_at ON public.compensation(created_at);

-- Comment
COMMENT ON TABLE public.compensation IS 'Stores employee bonuses, compensations, and allowances';
