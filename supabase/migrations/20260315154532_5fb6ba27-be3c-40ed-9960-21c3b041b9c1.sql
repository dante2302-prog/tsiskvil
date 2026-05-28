
-- Feature packages definition
CREATE TABLE public.feature_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ka text NOT NULL,
  description text,
  description_ka text,
  price_monthly numeric DEFAULT 0,
  price_yearly numeric DEFAULT 0,
  sort_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  color text DEFAULT 'blue',
  icon text DEFAULT 'Package',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Individual features
CREATE TABLE public.feature_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL UNIQUE,
  name text NOT NULL,
  name_ka text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'general',
  package_id uuid REFERENCES public.feature_packages(id) ON DELETE SET NULL,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Company feature access (which company has which features enabled)
CREATE TABLE public.company_features (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  feature_key text NOT NULL,
  is_enabled boolean DEFAULT true,
  enabled_at timestamptz DEFAULT now(),
  enabled_by uuid,
  expires_at timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(company_id, feature_key)
);

-- Company package subscriptions
CREATE TABLE public.company_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE NOT NULL,
  package_id uuid REFERENCES public.feature_packages(id) ON DELETE CASCADE NOT NULL,
  is_active boolean DEFAULT true,
  activated_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  activated_by uuid,
  created_at timestamptz DEFAULT now(),
  UNIQUE(company_id, package_id)
);

-- Enable RLS
ALTER TABLE public.feature_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_features ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_packages ENABLE ROW LEVEL SECURITY;

-- RLS policies - feature_packages (read for all authenticated, write for admin)
CREATE POLICY "Anyone can view packages" ON public.feature_packages FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage packages" ON public.feature_packages FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- RLS policies - feature_definitions
CREATE POLICY "Anyone can view features" ON public.feature_definitions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage features" ON public.feature_definitions FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- RLS policies - company_features
CREATE POLICY "Anyone can view company features" ON public.company_features FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage company features" ON public.company_features FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- RLS policies - company_packages
CREATE POLICY "Anyone can view company packages" ON public.company_packages FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage company packages" ON public.company_packages FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Insert default packages
INSERT INTO public.feature_packages (name, name_ka, description_ka, price_monthly, price_yearly, sort_order, color, icon) VALUES
('Starter', 'სტარტერი', 'ძირითადი HR ფუნქციები 50 თანამშრომლამდე', 350, 3360, 1, 'emerald', 'Zap'),
('Professional', 'პროფესიონალი', 'გაფართოებული ფუნქციები 200 თანამშრომლამდე', 450, 4320, 2, 'blue', 'Crown'),
('Enterprise', 'ენტერპრაიზი', 'სრული ფუნქციონალი ულიმიტო თანამშრომლებით', 0, 0, 3, 'purple', 'Building2');

-- Insert feature definitions mapped to packages
INSERT INTO public.feature_definitions (feature_key, name, name_ka, category, package_id, sort_order) VALUES
-- Core HR (Starter)
('core_hr', 'Core HR', 'ძირითადი HR', 'core', (SELECT id FROM feature_packages WHERE name = 'Starter'), 1),
('employees', 'Employees', 'თანამშრომლები', 'core', (SELECT id FROM feature_packages WHERE name = 'Starter'), 2),
('org_structure', 'Org Structure', 'ორგ. სტრუქტურა', 'core', (SELECT id FROM feature_packages WHERE name = 'Starter'), 3),
('documents', 'Documents', 'დოკუმენტები', 'core', (SELECT id FROM feature_packages WHERE name = 'Starter'), 4),
('contracts', 'Contracts', 'კონტრაქტები', 'core', (SELECT id FROM feature_packages WHERE name = 'Starter'), 5),
('contacts', 'Contacts', 'კონტაქტები', 'core', (SELECT id FROM feature_packages WHERE name = 'Starter'), 6),
-- Attendance (Starter)
('attendance', 'Attendance', 'დასწრება', 'attendance', (SELECT id FROM feature_packages WHERE name = 'Starter'), 10),
('work_schedules', 'Work Schedules', 'სამუშაო გრაფიკი', 'attendance', (SELECT id FROM feature_packages WHERE name = 'Starter'), 11),
('shifts', 'Shift Schedules', 'ცვლები', 'attendance', (SELECT id FROM feature_packages WHERE name = 'Starter'), 12),
('work_time', 'Work Time Tracking', 'სამუშაო დრო', 'attendance', (SELECT id FROM feature_packages WHERE name = 'Starter'), 13),
-- Leave (Starter)
('leave', 'Leave Management', 'შვებულებები', 'leave', (SELECT id FROM feature_packages WHERE name = 'Starter'), 20),
('leave_types', 'Leave Types', 'შვებულების ტიპები', 'leave', (SELECT id FROM feature_packages WHERE name = 'Starter'), 21),
('public_holidays', 'Public Holidays', 'უქმე დღეები', 'leave', (SELECT id FROM feature_packages WHERE name = 'Starter'), 22),
-- Payroll (Starter)
('payroll', 'Payroll', 'ხელფასი', 'finance', (SELECT id FROM feature_packages WHERE name = 'Starter'), 30),
-- Professional features
('recruitment', 'Recruitment', 'რეკრუტმენტი', 'recruitment', (SELECT id FROM feature_packages WHERE name = 'Professional'), 40),
('vacancies', 'Vacancies', 'ვაკანსიები', 'recruitment', (SELECT id FROM feature_packages WHERE name = 'Professional'), 41),
('candidates', 'Candidates', 'კანდიდატები', 'recruitment', (SELECT id FROM feature_packages WHERE name = 'Professional'), 42),
('sms', 'SMS Notifications', 'SMS შეტყობინებები', 'communication', (SELECT id FROM feature_packages WHERE name = 'Professional'), 50),
('gps_geofencing', 'GPS/Geofencing', 'GPS/გეოფენსინგი', 'attendance', (SELECT id FROM feature_packages WHERE name = 'Professional'), 51),
('okr', 'OKR Management', 'OKR მართვა', 'performance', (SELECT id FROM feature_packages WHERE name = 'Professional'), 52),
('training', 'Training', 'ტრეინინგი', 'development', (SELECT id FROM feature_packages WHERE name = 'Professional'), 53),
('budget', 'Budget Planning', 'ბიუჯეტი', 'finance', (SELECT id FROM feature_packages WHERE name = 'Professional'), 54),
('overtime', 'Overtime Management', 'ზეგანაკვეთური', 'attendance', (SELECT id FROM feature_packages WHERE name = 'Professional'), 55),
('benefits', 'Benefits', 'ბენეფიტები', 'finance', (SELECT id FROM feature_packages WHERE name = 'Professional'), 56),
('compensation', 'Compensation', 'კომპენსაცია', 'finance', (SELECT id FROM feature_packages WHERE name = 'Professional'), 57),
-- Enterprise features
('ai_assistant', 'AI Assistant', 'AI ასისტენტი', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 60),
('wellness', 'Employee Wellness', 'კეთილდღეობა', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 61),
('hr_analytics', 'HR Analytics', 'HR ანალიტიკა', 'analytics', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 62),
('engagement', 'Engagement Analytics', 'ჩართულობა', 'analytics', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 63),
('headcount', 'Headcount Planning', 'Headcount', 'analytics', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 64),
('skills_matrix', 'Skills Matrix', 'კომპეტენციები', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 65),
('exit_interview', 'Exit Interview', 'Offboarding', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 66),
('internal_mobility', 'Internal Mobility', 'შიდა მობილობა', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 67),
('compliance', 'Compliance', 'შესაბამისობა', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 68),
('data_protection', 'Data Protection', 'მონაცემთა დაცვა', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 69),
('audit_logs', 'Audit Logs', 'აუდიტ ლოგები', 'advanced', (SELECT id FROM feature_packages WHERE name = 'Enterprise'), 70);

-- Helper function to check feature access
CREATE OR REPLACE FUNCTION public.has_feature(_company_id uuid, _feature_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_features
    WHERE company_id = _company_id
      AND feature_key = _feature_key
      AND is_enabled = true
      AND (expires_at IS NULL OR expires_at > now())
  )
$$;
