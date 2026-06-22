ALTER TABLE public.payroll
  ADD COLUMN IF NOT EXISTS is_retroactive boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS retroactive_period_start date,
  ADD COLUMN IF NOT EXISTS retroactive_period_end date,
  ADD COLUMN IF NOT EXISTS retroactive_reason text;

CREATE INDEX IF NOT EXISTS idx_payroll_is_retroactive ON public.payroll(is_retroactive) WHERE is_retroactive = true;