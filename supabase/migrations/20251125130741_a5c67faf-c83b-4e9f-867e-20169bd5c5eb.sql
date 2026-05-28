-- Add citizenship/residency field to employees table
ALTER TABLE employees 
ADD COLUMN residency_status TEXT CHECK (residency_status IN ('resident', 'non_resident'));

COMMENT ON COLUMN employees.residency_status IS 'Employee residency status: resident or non_resident';