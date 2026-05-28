-- Add education_level column to employees table
ALTER TABLE public.employees
ADD COLUMN IF NOT EXISTS education_level TEXT;

COMMENT ON COLUMN public.employees.education_level IS 'განათლების დონე (საშუალო, ბაკალავრი, მაგისტრი, დოქტორი და ა.შ.)';