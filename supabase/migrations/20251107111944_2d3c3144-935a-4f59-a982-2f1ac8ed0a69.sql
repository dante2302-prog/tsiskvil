-- Create budget_expenses table for detailed expense tracking
CREATE TABLE public.budget_expenses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  budget_plan_id UUID REFERENCES public.budget_plans(id) ON DELETE CASCADE,
  expense_date DATE NOT NULL,
  amount NUMERIC NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  department_id UUID REFERENCES public.departments(id),
  fiscal_year INTEGER NOT NULL,
  fiscal_quarter INTEGER,
  fiscal_month INTEGER,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.budget_expenses ENABLE ROW LEVEL SECURITY;

-- Admins and HR can manage all expenses
CREATE POLICY "Admins and HR can manage expenses"
  ON public.budget_expenses
  FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Department managers can create expenses for their department
CREATE POLICY "Department managers can create expenses"
  ON public.budget_expenses
  FOR INSERT
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR department_id IN (
      SELECT d.id FROM departments d 
      JOIN employees e ON e.id = d.manager_id 
      WHERE e.user_id = auth.uid()
    )
  );

-- Users can view expenses for their department or all if admin/hr
CREATE POLICY "Users can view expenses"
  ON public.budget_expenses
  FOR SELECT
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR department_id IN (
      SELECT d.id FROM departments d 
      JOIN employees e ON e.id = d.manager_id 
      WHERE e.user_id = auth.uid()
    )
  );

-- Create index for performance
CREATE INDEX idx_budget_expenses_budget_plan ON public.budget_expenses(budget_plan_id);
CREATE INDEX idx_budget_expenses_department ON public.budget_expenses(department_id);
CREATE INDEX idx_budget_expenses_date ON public.budget_expenses(expense_date);

-- Create updated_at trigger
CREATE TRIGGER update_budget_expenses_updated_at
  BEFORE UPDATE ON public.budget_expenses
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();