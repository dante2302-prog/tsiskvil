-- Add overtime multiplier column to public_holidays table
ALTER TABLE public.public_holidays
ADD COLUMN overtime_multiplier numeric DEFAULT 1.5 CHECK (overtime_multiplier >= 1.0 AND overtime_multiplier <= 5.0);

COMMENT ON COLUMN public.public_holidays.overtime_multiplier IS 'ოვერთაიმის კოეფიციენტი დღესასწაულებში მუშაობისთვის (მაგ: 1.5 = 150%, 2.0 = 200%)';