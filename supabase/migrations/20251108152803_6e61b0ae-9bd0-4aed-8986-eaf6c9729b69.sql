-- Add employee_number and position columns to employees table
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS employee_number TEXT,
ADD COLUMN IF NOT EXISTS position TEXT;