-- Add temporary_password field to employees table
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS temporary_password TEXT,
ADD COLUMN IF NOT EXISTS password_reset_at TIMESTAMP WITH TIME ZONE;