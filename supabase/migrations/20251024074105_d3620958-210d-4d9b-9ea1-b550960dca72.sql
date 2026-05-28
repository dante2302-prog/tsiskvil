-- Add new fields to employees table
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS gender text CHECK (gender IN ('male', 'female', 'other')),
ADD COLUMN IF NOT EXISTS date_of_birth date,
ADD COLUMN IF NOT EXISTS termination_date date,
ADD COLUMN IF NOT EXISTS termination_reason text;

-- Add comment for clarity
COMMENT ON COLUMN employees.gender IS 'Employee gender: male, female, or other';
COMMENT ON COLUMN employees.date_of_birth IS 'Employee date of birth';
COMMENT ON COLUMN employees.termination_date IS 'Date when employee left the company';
COMMENT ON COLUMN employees.termination_reason IS 'Reason for termination';