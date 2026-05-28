-- Add sick leave certificate (ბიულეტინი) fields to leave_requests table
-- According to Georgian labor law

ALTER TABLE leave_requests 
ADD COLUMN IF NOT EXISTS sick_leave_certificate_number TEXT,
ADD COLUMN IF NOT EXISTS sick_leave_issue_date DATE,
ADD COLUMN IF NOT EXISTS sick_leave_start_date DATE,
ADD COLUMN IF NOT EXISTS sick_leave_end_date DATE,
ADD COLUMN IF NOT EXISTS sick_leave_compensation_percentage NUMERIC CHECK (sick_leave_compensation_percentage IN (100, 80, 70));

COMMENT ON COLUMN leave_requests.sick_leave_certificate_number IS 'Sick leave certificate (ბიულეტინი) number issued by medical institution';
COMMENT ON COLUMN leave_requests.sick_leave_issue_date IS 'Date when the sick leave certificate was issued';
COMMENT ON COLUMN leave_requests.sick_leave_start_date IS 'Start date of sick leave period on certificate';
COMMENT ON COLUMN leave_requests.sick_leave_end_date IS 'End date of sick leave period on certificate';
COMMENT ON COLUMN leave_requests.sick_leave_compensation_percentage IS 'Compensation percentage according to Georgian law: 100% (work injury/pregnancy), 80% (general illness), 70% (special cases)';