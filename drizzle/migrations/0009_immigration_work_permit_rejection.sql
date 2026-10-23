ALTER TABLE public.employee_immigration
  ADD COLUMN IF NOT EXISTS work_permit_rejected boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS work_permit_rejected_at date,
  ADD COLUMN IF NOT EXISTS work_permit_reapplied_at date;