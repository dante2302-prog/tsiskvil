-- Create benefit_plans table
CREATE TABLE IF NOT EXISTS public.benefit_plans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan_name TEXT NOT NULL,
  plan_type TEXT NOT NULL,
  provider_name TEXT NOT NULL,
  provider_contact TEXT,
  coverage_details TEXT,
  employee_contribution DECIMAL(10, 2) DEFAULT 0,
  employer_contribution DECIMAL(10, 2) DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  enrollment_start_date DATE,
  enrollment_end_date DATE,
  coverage_start_date DATE,
  coverage_end_date DATE,
  eligibility_criteria TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create employee_benefit_enrollments table
CREATE TABLE IF NOT EXISTS public.employee_benefit_enrollments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  benefit_plan_id UUID NOT NULL REFERENCES public.benefit_plans(id) ON DELETE CASCADE,
  enrollment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT DEFAULT 'active',
  coverage_level TEXT,
  employee_contribution DECIMAL(10, 2) DEFAULT 0,
  employer_contribution DECIMAL(10, 2) DEFAULT 0,
  start_date DATE,
  end_date DATE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.benefit_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_benefit_enrollments ENABLE ROW LEVEL SECURITY;

-- RLS Policies for benefit_plans
-- Everyone can view active benefit plans
CREATE POLICY "Anyone can view active benefit plans"
  ON public.benefit_plans
  FOR SELECT
  USING (is_active = true OR auth.uid() IN (
    SELECT user_id FROM public.user_roles 
    WHERE role IN ('admin', 'hr_manager')
  ));

-- Only admin and hr_manager can insert benefit plans
CREATE POLICY "Admin and HR can insert benefit plans"
  ON public.benefit_plans
  FOR INSERT
  WITH CHECK (auth.uid() IN (
    SELECT user_id FROM public.user_roles 
    WHERE role IN ('admin', 'hr_manager')
  ));

-- Only admin and hr_manager can update benefit plans
CREATE POLICY "Admin and HR can update benefit plans"
  ON public.benefit_plans
  FOR UPDATE
  USING (auth.uid() IN (
    SELECT user_id FROM public.user_roles 
    WHERE role IN ('admin', 'hr_manager')
  ));

-- Only admin and hr_manager can delete benefit plans
CREATE POLICY "Admin and HR can delete benefit plans"
  ON public.benefit_plans
  FOR DELETE
  USING (auth.uid() IN (
    SELECT user_id FROM public.user_roles 
    WHERE role IN ('admin', 'hr_manager')
  ));

-- RLS Policies for employee_benefit_enrollments
-- Employees can view their own enrollments, admin/hr can view all
CREATE POLICY "Employees can view own enrollments"
  ON public.employee_benefit_enrollments
  FOR SELECT
  USING (
    employee_id IN (
      SELECT id FROM public.employees WHERE user_id = auth.uid()
    )
    OR auth.uid() IN (
      SELECT user_id FROM public.user_roles 
      WHERE role IN ('admin', 'hr_manager')
    )
  );

-- Employees can enroll themselves, admin/hr can enroll anyone
CREATE POLICY "Employees can enroll in benefits"
  ON public.employee_benefit_enrollments
  FOR INSERT
  WITH CHECK (
    employee_id IN (
      SELECT id FROM public.employees WHERE user_id = auth.uid()
    )
    OR auth.uid() IN (
      SELECT user_id FROM public.user_roles 
      WHERE role IN ('admin', 'hr_manager')
    )
  );

-- Only admin/hr can update enrollments
CREATE POLICY "Admin and HR can update enrollments"
  ON public.employee_benefit_enrollments
  FOR UPDATE
  USING (auth.uid() IN (
    SELECT user_id FROM public.user_roles 
    WHERE role IN ('admin', 'hr_manager')
  ));

-- Only admin/hr can delete enrollments
CREATE POLICY "Admin and HR can delete enrollments"
  ON public.employee_benefit_enrollments
  FOR DELETE
  USING (auth.uid() IN (
    SELECT user_id FROM public.user_roles 
    WHERE role IN ('admin', 'hr_manager')
  ));

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_benefit_plans_active ON public.benefit_plans(is_active);
CREATE INDEX IF NOT EXISTS idx_benefit_plans_type ON public.benefit_plans(plan_type);
CREATE INDEX IF NOT EXISTS idx_employee_enrollments_employee ON public.employee_benefit_enrollments(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_enrollments_plan ON public.employee_benefit_enrollments(benefit_plan_id);
CREATE INDEX IF NOT EXISTS idx_employee_enrollments_status ON public.employee_benefit_enrollments(status);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION public.update_benefit_plans_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_benefit_plans_updated_at
  BEFORE UPDATE ON public.benefit_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_benefit_plans_updated_at();

CREATE TRIGGER update_employee_benefit_enrollments_updated_at
  BEFORE UPDATE ON public.employee_benefit_enrollments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_benefit_plans_updated_at();