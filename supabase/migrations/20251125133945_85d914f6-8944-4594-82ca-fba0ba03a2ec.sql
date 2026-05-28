-- Remove residency_status column from employees table
ALTER TABLE employees 
DROP COLUMN IF EXISTS residency_status;