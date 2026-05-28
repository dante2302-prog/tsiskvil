
CREATE TABLE public.employee_risk_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid REFERENCES public.employees(id) ON DELETE CASCADE NOT NULL,
  risk_score integer NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
  risk_level text NOT NULL DEFAULT 'low',
  risk_factors jsonb DEFAULT '[]'::jsonb,
  recommendations jsonb DEFAULT '[]'::jsonb,
  assessed_at timestamptz DEFAULT now(),
  assessed_by uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.employee_risk_assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin and HR can view risk assessments"
ON public.employee_risk_assessments
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Admin and HR can insert risk assessments"
ON public.employee_risk_assessments
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Admin and HR can update risk assessments"
ON public.employee_risk_assessments
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Admin and HR can delete risk assessments"
ON public.employee_risk_assessments
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);
