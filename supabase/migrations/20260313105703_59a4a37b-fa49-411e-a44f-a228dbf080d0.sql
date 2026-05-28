
CREATE TABLE public.compliance_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_date DATE NOT NULL,
  department TEXT DEFAULT 'all',
  total_employees INTEGER NOT NULL DEFAULT 0,
  work_hour_violations INTEGER NOT NULL DEFAULT 0,
  overtime_violations INTEGER NOT NULL DEFAULT 0,
  night_work_count INTEGER NOT NULL DEFAULT 0,
  rest_period_violations INTEGER NOT NULL DEFAULT 0,
  leave_compliance_rate NUMERIC(5,2) DEFAULT 0,
  pension_compliance_rate NUMERIC(5,2) DEFAULT 0,
  overall_score NUMERIC(5,2) NOT NULL DEFAULT 100,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(snapshot_date, department)
);

ALTER TABLE public.compliance_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can view compliance snapshots"
  ON public.compliance_snapshots FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "System can insert compliance snapshots"
  ON public.compliance_snapshots FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );
