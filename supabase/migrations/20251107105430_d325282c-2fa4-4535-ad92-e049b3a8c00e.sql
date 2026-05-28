-- Drop existing policies if any
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.budget_plans;
DROP POLICY IF EXISTS "Enable insert for authenticated users" ON public.budget_plans;
DROP POLICY IF EXISTS "Enable update for authenticated users" ON public.budget_plans;
DROP POLICY IF EXISTS "Enable delete for authenticated users" ON public.budget_plans;

-- Enable RLS on budget_plans table
ALTER TABLE public.budget_plans ENABLE ROW LEVEL SECURITY;

-- Create policies for budget_plans table
-- Allow admins and HR managers full access
CREATE POLICY "Admins and HR can view all budgets"
ON public.budget_plans
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Admins and HR can insert budgets"
ON public.budget_plans
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Admins and HR can update budgets"
ON public.budget_plans
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Admins and HR can delete budgets"
ON public.budget_plans
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- Grant necessary permissions for the budget forecast function
GRANT SELECT ON public.budget_plans TO authenticated;
GRANT SELECT ON public.departments TO authenticated;