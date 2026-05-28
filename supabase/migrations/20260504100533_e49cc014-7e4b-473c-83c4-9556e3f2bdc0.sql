ALTER TABLE public.smart_academy_enrollments
ADD COLUMN IF NOT EXISTS quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 1 AND quantity <= 50);