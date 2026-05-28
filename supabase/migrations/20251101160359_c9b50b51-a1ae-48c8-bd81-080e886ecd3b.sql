-- ბენეფიტების და დაქვითვების სისტემა

-- 1. ბენეფიტების ტიპები
CREATE TABLE IF NOT EXISTS public.benefit_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_ka TEXT,
  description TEXT,
  calculation_method TEXT NOT NULL, -- fixed_amount, percentage, custom
  default_amount NUMERIC,
  is_taxable BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.benefit_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active benefit types"
ON public.benefit_types
FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage benefit types"
ON public.benefit_types
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- 2. თანამშრომლის ბენეფიტები
CREATE TABLE IF NOT EXISTS public.employee_benefits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL,
  benefit_type_id UUID REFERENCES public.benefit_types(id),
  amount NUMERIC NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.employee_benefits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Employees can view their own benefits"
ON public.employee_benefits
FOR SELECT
USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admins and HR can manage benefits"
ON public.employee_benefits
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- 3. დაქვითვების ტიპები
CREATE TABLE IF NOT EXISTS public.deduction_types (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_ka TEXT,
  description TEXT,
  calculation_method TEXT NOT NULL, -- fixed_amount, percentage, custom
  default_amount NUMERIC,
  is_mandatory BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.deduction_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active deduction types"
ON public.deduction_types
FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage deduction types"
ON public.deduction_types
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- 4. თანამშრომლის დაქვითვები
CREATE TABLE IF NOT EXISTS public.employee_deductions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL,
  deduction_type_id UUID REFERENCES public.deduction_types(id),
  amount NUMERIC NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.employee_deductions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Employees can view their own deductions"
ON public.employee_deductions
FOR SELECT
USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admins and HR can manage deductions"
ON public.employee_deductions
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- 5. შვებულების ანაზღაურების ისტორია (3 თვის საშუალოსთვის)
CREATE TABLE IF NOT EXISTS public.salary_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  base_salary NUMERIC NOT NULL,
  total_benefits NUMERIC DEFAULT 0,
  total_deductions NUMERIC DEFAULT 0,
  gross_salary NUMERIC NOT NULL,
  net_salary NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(employee_id, month, year)
);

ALTER TABLE public.salary_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Employees can view their own salary history"
ON public.salary_history
FOR SELECT
USING (employee_id = get_current_employee_id() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Admins and HR can manage salary history"
ON public.salary_history
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- 6. დოკუმენტების დადასტურება
ALTER TABLE public.document_signatures 
ADD COLUMN IF NOT EXISTS viewed_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS document_url TEXT;

-- Triggers
CREATE TRIGGER update_benefit_types_updated_at
BEFORE UPDATE ON public.benefit_types
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_employee_benefits_updated_at
BEFORE UPDATE ON public.employee_benefits
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_deduction_types_updated_at
BEFORE UPDATE ON public.deduction_types
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_employee_deductions_updated_at
BEFORE UPDATE ON public.employee_deductions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes
CREATE INDEX IF NOT EXISTS idx_employee_benefits_employee ON public.employee_benefits(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_benefits_active ON public.employee_benefits(is_active);
CREATE INDEX IF NOT EXISTS idx_employee_deductions_employee ON public.employee_deductions(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_deductions_active ON public.employee_deductions(is_active);
CREATE INDEX IF NOT EXISTS idx_salary_history_employee ON public.salary_history(employee_id);

-- Insert default benefit types
INSERT INTO public.benefit_types (name, name_ka, description, calculation_method, default_amount, is_taxable) VALUES
('დაზღვევა', 'დაზღვევა', 'ჯანმრთელობის დაზღვევა', 'fixed_amount', 0, false),
('სატელეფონო ლიმიტი', 'სატელეფონო ლიმიტი', 'მობილური ტელეფონის ხარჯების ანაზღაურება', 'fixed_amount', 0, false),
('ფიტპასი', 'ფიტპასი', 'ფიტნეს დარბაზის აბონემენტი', 'fixed_amount', 0, false),
('ტრანსპორტის ანაზღაურება', 'ტრანსპორტის ანაზღაურება', 'სამუშაოზე მისვლის ხარჯები', 'fixed_amount', 0, false),
('საკვების ვაუჩერი', 'საკვების ვაუჩერი', 'სადილის ხარჯების ანაზღაურება', 'fixed_amount', 0, false),
('პრემია', 'პრემია', 'წარმადობის პრემია', 'percentage', 0, true);

-- Insert default deduction types
INSERT INTO public.deduction_types (name, name_ka, description, calculation_method, default_amount, is_mandatory) VALUES
('საშემოსავლო გადასახადი', 'საშემოსავლო გადასახადი', '20% საშემოსავლო გადასახადი', 'percentage', 20, true),
('პენსია', 'პენსია', '2% პენსიის გადასახადი', 'percentage', 2, true),
('სესხის დაფარვა', 'სესხის დაფარვა', 'თანამშრომლის სესხის დაფარვა', 'fixed_amount', 0, false),
('დაგვიანების ჯარიმა', 'დაგვიანების ჯარიმა', 'დაგვიანებისთვის ჯარიმა', 'fixed_amount', 0, false);