-- ფაზა 1: სისტემის კონფიგურაცია და თანამშრომლების ისტორია

-- 1. შვებულების ტიპების ცხრილი
CREATE TABLE public.leave_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT,
  days_allowed INTEGER NOT NULL DEFAULT 0,
  requires_approval BOOLEAN NOT NULL DEFAULT true,
  approver_role app_role DEFAULT 'hr_manager'::app_role,
  is_paid BOOLEAN NOT NULL DEFAULT true,
  color TEXT DEFAULT 'blue',
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.leave_types ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active leave types"
ON public.leave_types FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage leave types"
ON public.leave_types FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 2. დოკუმენტების პოლიტიკის კონფიგურაცია
CREATE TABLE public.document_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_name TEXT NOT NULL,
  document_category TEXT NOT NULL,
  requires_signature BOOLEAN NOT NULL DEFAULT false,
  requires_approval BOOLEAN NOT NULL DEFAULT false,
  approver_role app_role DEFAULT 'hr_manager'::app_role,
  retention_days INTEGER,
  auto_expire BOOLEAN NOT NULL DEFAULT false,
  notification_days_before INTEGER DEFAULT 30,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.document_policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active policies"
ON public.document_policies FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage policies"
ON public.document_policies FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- 3. თანამშრომლების ისტორია (პოზიცია, ხელფასი, დეპარტამენტი)
CREATE TABLE public.employee_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  change_type TEXT NOT NULL, -- 'promotion', 'position_change', 'salary_change', 'department_change', 'termination'
  previous_position TEXT,
  new_position TEXT,
  previous_department TEXT,
  new_department TEXT,
  previous_salary NUMERIC,
  new_salary NUMERIC,
  effective_date DATE NOT NULL,
  reason TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.employee_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage employee history"
ON public.employee_history FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Employees can view their own history"
ON public.employee_history FOR SELECT
USING (
  employee_id IN (
    SELECT id FROM public.employees 
    WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  ) OR 
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 4. ხელშეკრულებების ცხრილი
CREATE TABLE public.contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  contract_type TEXT NOT NULL, -- 'permanent', 'fixed_term', 'probation', 'freelance'
  contract_number TEXT,
  start_date DATE NOT NULL,
  end_date DATE,
  position TEXT NOT NULL,
  salary NUMERIC NOT NULL,
  terms TEXT,
  document_id UUID REFERENCES public.documents(id),
  status TEXT NOT NULL DEFAULT 'active', -- 'active', 'expired', 'terminated', 'renewed'
  notification_sent BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage contracts"
ON public.contracts FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Employees can view their own contracts"
ON public.contracts FOR SELECT
USING (
  employee_id IN (
    SELECT id FROM public.employees 
    WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  ) OR 
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 5. Triggers for updated_at
CREATE TRIGGER update_leave_types_updated_at
  BEFORE UPDATE ON public.leave_types
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_document_policies_updated_at
  BEFORE UPDATE ON public.document_policies
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_contracts_updated_at
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 6. განაახლოთ leave_requests ცხრილი leave_type_id-ის დასამატებლად
ALTER TABLE public.leave_requests 
ADD COLUMN leave_type_id UUID REFERENCES public.leave_types(id);

-- 7. ინდექსები პროდუქტიულობისთვის
CREATE INDEX idx_employee_history_employee ON public.employee_history(employee_id);
CREATE INDEX idx_employee_history_date ON public.employee_history(effective_date);
CREATE INDEX idx_contracts_employee ON public.contracts(employee_id);
CREATE INDEX idx_contracts_status ON public.contracts(status);
CREATE INDEX idx_contracts_end_date ON public.contracts(end_date) WHERE end_date IS NOT NULL;