
CREATE TABLE public.payroll_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'running',
  records_processed INTEGER NOT NULL DEFAULT 0,
  total_net_amount NUMERIC NOT NULL DEFAULT 0,
  triggered_by TEXT NOT NULL DEFAULT 'cron',
  triggered_by_user_id UUID,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payroll_runs_period ON public.payroll_runs(year DESC, month DESC, started_at DESC);
CREATE INDEX idx_payroll_runs_status ON public.payroll_runs(status);

ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin and HR can view payroll runs"
ON public.payroll_runs
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

CREATE POLICY "Service role manages payroll runs"
ON public.payroll_runs
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);
