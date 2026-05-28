
-- Remove temporary_password and password_reset_at columns from employees table
-- These columns stored plaintext passwords which is a security risk
-- The password reset flow uses Supabase Auth directly and doesn't need these columns
ALTER TABLE public.employees DROP COLUMN IF EXISTS temporary_password;
ALTER TABLE public.employees DROP COLUMN IF EXISTS password_reset_at;
