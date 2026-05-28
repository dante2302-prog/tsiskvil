-- Remove variance column from budget_expenses table as it's not needed there
-- variance should only exist in budget_plans table

ALTER TABLE budget_expenses 
DROP COLUMN IF EXISTS variance;