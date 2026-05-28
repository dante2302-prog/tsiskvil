-- Add new fields to employees table for probation period and dual citizenship
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS is_probation BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS probation_months INTEGER,
ADD COLUMN IF NOT EXISTS is_dual_citizen BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS citizenship_countries TEXT[];