-- Add pension account number to employees
ALTER TABLE public.employees 
ADD COLUMN pension_account_number TEXT;

COMMENT ON COLUMN public.employees.pension_account_number IS 'საპენსიო ანგარიშის ნომერი';

-- Create pension payments table
CREATE TABLE public.pension_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  period_month INTEGER NOT NULL,
  period_year INTEGER NOT NULL,
  employee_contribution NUMERIC(10,2) NOT NULL DEFAULT 0,
  employer_contribution NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10,2) GENERATED ALWAYS AS (employee_contribution + employer_contribution) STORED,
  base_salary NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payment_reference TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.pension_payments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins and HR can manage pension payments"
ON public.pension_payments
FOR ALL
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Employees can view their own pension payments"
ON public.pension_payments
FOR SELECT
USING (
  employee_id IN (
    SELECT id FROM public.employees WHERE user_id = auth.uid()
  ) OR
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Create index for better performance
CREATE INDEX idx_pension_payments_employee ON public.pension_payments(employee_id);
CREATE INDEX idx_pension_payments_period ON public.pension_payments(period_year, period_month);
CREATE INDEX idx_pension_payments_status ON public.pension_payments(status);

-- Update timestamp trigger
CREATE TRIGGER update_pension_payments_updated_at
BEFORE UPDATE ON public.pension_payments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();