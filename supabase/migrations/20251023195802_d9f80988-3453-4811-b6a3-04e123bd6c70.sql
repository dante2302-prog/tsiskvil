-- ფაზა 2: სახელფასე, დასწრება, ორგანიზაცია

-- 1. დეპარტამენტების/განყოფილებების ცხრილი
CREATE TABLE public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT,
  parent_department_id UUID REFERENCES public.departments(id),
  manager_id UUID REFERENCES public.employees(id),
  budget NUMERIC,
  headcount_limit INTEGER,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active departments"
ON public.departments FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage departments"
ON public.departments FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 2. პოზიციების/როლების ცხრილი (საშტატო)
CREATE TABLE public.positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  department_id UUID REFERENCES public.departments(id),
  level TEXT, -- 'junior', 'mid', 'senior', 'lead', 'manager', 'director'
  min_salary NUMERIC,
  max_salary NUMERIC,
  required_skills TEXT[],
  responsibilities TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  headcount INTEGER DEFAULT 1,
  filled_count INTEGER DEFAULT 0,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.positions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active positions"
ON public.positions FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage positions"
ON public.positions FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 3. სახელფასის კომპონენტები (ბონუსები, დამატებები, დაქვითვები)
CREATE TABLE public.payroll_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT,
  component_type TEXT NOT NULL, -- 'bonus', 'allowance', 'deduction', 'overtime'
  calculation_type TEXT NOT NULL, -- 'fixed', 'percentage', 'hours_based'
  is_taxable BOOLEAN NOT NULL DEFAULT true,
  is_recurring BOOLEAN NOT NULL DEFAULT false,
  applies_to_all BOOLEAN NOT NULL DEFAULT false,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payroll_components ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active payroll components"
ON public.payroll_components FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage payroll components"
ON public.payroll_components FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 4. სახელფასის დეტალები (ბონუსები, დამატებები თითოეული ჩანაწერისთვის)
CREATE TABLE public.payroll_details (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payroll_id UUID NOT NULL REFERENCES public.payroll(id) ON DELETE CASCADE,
  component_id UUID NOT NULL REFERENCES public.payroll_components(id),
  amount NUMERIC NOT NULL,
  hours NUMERIC, -- for hours-based calculations
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payroll_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage payroll details"
ON public.payroll_details FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Employees can view their own payroll details"
ON public.payroll_details FOR SELECT
USING (
  payroll_id IN (
    SELECT id FROM public.payroll 
    WHERE employee_id IN (
      SELECT id FROM public.employees 
      WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
    )
  ) OR 
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 5. დასწრების მეთოდები/მოწყობილობები
CREATE TABLE public.attendance_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_name TEXT NOT NULL,
  device_type TEXT NOT NULL, -- 'card_reader', 'tablet', 'mobile_app', 'biometric'
  location TEXT,
  ip_address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_sync TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.attendance_devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage devices"
ON public.attendance_devices FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Anyone can view active devices"
ON public.attendance_devices FOR SELECT
USING (is_active = true);

-- 6. განაახლოთ დასწრების ცხრილი მოწყობილობის ინფორმაციით
ALTER TABLE public.attendance 
ADD COLUMN device_id UUID REFERENCES public.attendance_devices(id),
ADD COLUMN check_in_method TEXT DEFAULT 'manual', -- 'manual', 'card', 'biometric', 'mobile', 'tablet'
ADD COLUMN check_out_method TEXT,
ADD COLUMN check_in_location TEXT,
ADD COLUMN check_out_location TEXT,
ADD COLUMN overtime_hours NUMERIC DEFAULT 0,
ADD COLUMN break_duration NUMERIC DEFAULT 0; -- in minutes

-- 7. ბიუჯეტის დაგეგმვა
CREATE TABLE public.budget_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id),
  fiscal_year INTEGER NOT NULL,
  fiscal_quarter INTEGER, -- 1, 2, 3, 4
  fiscal_month INTEGER, -- 1-12
  category TEXT NOT NULL, -- 'salary', 'benefits', 'training', 'recruitment', 'other'
  planned_amount NUMERIC NOT NULL,
  actual_amount NUMERIC DEFAULT 0,
  variance NUMERIC GENERATED ALWAYS AS (actual_amount - planned_amount) STORED,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.budget_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage budget plans"
ON public.budget_plans FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Department managers can view their budget"
ON public.budget_plans FOR SELECT
USING (
  department_id IN (
    SELECT id FROM public.departments 
    WHERE manager_id IN (
      SELECT id FROM public.employees 
      WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
    )
  ) OR 
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 8. Triggers
CREATE TRIGGER update_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_positions_updated_at
  BEFORE UPDATE ON public.positions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payroll_components_updated_at
  BEFORE UPDATE ON public.payroll_components
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_attendance_devices_updated_at
  BEFORE UPDATE ON public.attendance_devices
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_budget_plans_updated_at
  BEFORE UPDATE ON public.budget_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 9. ინდექსები
CREATE INDEX idx_departments_parent ON public.departments(parent_department_id);
CREATE INDEX idx_departments_manager ON public.departments(manager_id);
CREATE INDEX idx_positions_department ON public.positions(department_id);
CREATE INDEX idx_payroll_details_payroll ON public.payroll_details(payroll_id);
CREATE INDEX idx_payroll_details_component ON public.payroll_details(component_id);
CREATE INDEX idx_attendance_device ON public.attendance(device_id);
CREATE INDEX idx_budget_plans_department ON public.budget_plans(department_id);
CREATE INDEX idx_budget_plans_year ON public.budget_plans(fiscal_year);

-- 10. View for department hierarchy
CREATE OR REPLACE VIEW public.department_hierarchy AS
WITH RECURSIVE dept_tree AS (
  SELECT 
    id, 
    name, 
    parent_department_id, 
    manager_id,
    budget,
    1 as level,
    ARRAY[name] as path
  FROM public.departments
  WHERE parent_department_id IS NULL AND is_active = true
  
  UNION ALL
  
  SELECT 
    d.id, 
    d.name, 
    d.parent_department_id, 
    d.manager_id,
    d.budget,
    dt.level + 1,
    dt.path || d.name
  FROM public.departments d
  INNER JOIN dept_tree dt ON d.parent_department_id = dt.id
  WHERE d.is_active = true
)
SELECT * FROM dept_tree;