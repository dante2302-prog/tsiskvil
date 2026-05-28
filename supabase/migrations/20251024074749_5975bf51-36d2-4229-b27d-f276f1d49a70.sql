-- Update gender constraint to only allow male and female
ALTER TABLE employees 
DROP CONSTRAINT IF EXISTS employees_gender_check;

ALTER TABLE employees 
ADD CONSTRAINT employees_gender_check 
CHECK (gender IN ('male', 'female'));