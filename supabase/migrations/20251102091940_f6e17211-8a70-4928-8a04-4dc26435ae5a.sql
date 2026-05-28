-- Add separate columns for income tax and pension to salary_history

ALTER TABLE salary_history 
ADD COLUMN IF NOT EXISTS income_tax numeric DEFAULT 0;

ALTER TABLE salary_history 
ADD COLUMN IF NOT EXISTS pension_tax numeric DEFAULT 0;

-- Update existing records to split total_deductions
UPDATE salary_history
SET 
  income_tax = ROUND(gross_salary * 0.20, 2),
  pension_tax = ROUND(gross_salary * 0.02, 2)
WHERE income_tax IS NULL OR pension_tax IS NULL;