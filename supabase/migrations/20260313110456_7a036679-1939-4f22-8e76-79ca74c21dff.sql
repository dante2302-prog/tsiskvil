
-- Safety training records for compliance tracking
CREATE TABLE public.safety_training_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  training_type TEXT NOT NULL DEFAULT 'general_safety',
  training_date DATE NOT NULL,
  next_due_date DATE,
  instructor_name TEXT,
  certificate_number TEXT,
  is_valid BOOLEAN DEFAULT true,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.safety_training_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage safety training"
  ON public.safety_training_records FOR ALL
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Employees can view own safety training"
  ON public.safety_training_records FOR SELECT
  TO authenticated
  USING (
    employee_id = public.get_current_employee_id()
  );

-- Medical checkups table
CREATE TABLE public.medical_checkups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  checkup_type TEXT NOT NULL DEFAULT 'periodic',
  checkup_date DATE NOT NULL,
  next_checkup_date DATE,
  result TEXT DEFAULT 'fit',
  medical_institution TEXT,
  doctor_name TEXT,
  certificate_number TEXT,
  restrictions TEXT,
  is_valid BOOLEAN DEFAULT true,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.medical_checkups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage medical checkups"
  ON public.medical_checkups FOR ALL
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Employees can view own medical checkups"
  ON public.medical_checkups FOR SELECT
  TO authenticated
  USING (
    employee_id = public.get_current_employee_id()
  );
