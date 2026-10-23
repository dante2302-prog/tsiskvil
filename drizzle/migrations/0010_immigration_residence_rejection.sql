ALTER TABLE public.employee_immigration
  ADD COLUMN IF NOT EXISTS residence_rejected boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS residence_rejected_at date,
  ADD COLUMN IF NOT EXISTS residence_reapplied_at date;