-- Add pension fund contribution tracking to payroll system
-- According to Georgian law (2025): 2% employee + 2% employer = 4% total

-- Add pension contribution columns to benefit_types and deduction_types if not exists
ALTER TABLE benefit_types 
ADD COLUMN IF NOT EXISTS pension_contribution_rate numeric DEFAULT 0;

ALTER TABLE deduction_types 
ADD COLUMN IF NOT EXISTS pension_contribution_rate numeric DEFAULT 0;

-- Insert pension fund as mandatory deduction type (employee contribution)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM deduction_types WHERE name = 'Pension Fund Employee Contribution') THEN
    INSERT INTO deduction_types (
      id,
      name,
      name_ka,
      description,
      calculation_method,
      is_mandatory,
      is_active,
      default_amount,
      pension_contribution_rate
    ) VALUES (
      gen_random_uuid(),
      'Pension Fund Employee Contribution',
      'საპენსიო ფონდის შენატანი (თანამშრომელი)',
      'სავალდებულო საპენსიო შენატანი - 2% ხელფასიდან (საქართველოს კანონმდებლობა 2025)',
      'percentage',
      true,
      true,
      2.0,
      2.0
    );
  END IF;
END $$;

-- Insert employer pension contribution as a tracked item
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM deduction_types WHERE name = 'Pension Fund Employer Contribution') THEN
    INSERT INTO deduction_types (
      id,
      name,
      name_ka,
      description,
      calculation_method,
      is_mandatory,
      is_active,
      default_amount,
      pension_contribution_rate
    ) VALUES (
      gen_random_uuid(),
      'Pension Fund Employer Contribution',
      'საპენსიო ფონდის შენატანი (დამსაქმებელი)',
      'დამსაქმებლის საპენსიო შენატანი - 2% ხელფასიდან (საქართველოს კანონმდებლობა 2025)',
      'percentage',
      true,
      true,
      2.0,
      2.0
    );
  END IF;
END $$;

-- Add minimum wage validation column to employees table
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS minimum_wage_compliant boolean DEFAULT true;

-- Add comment explaining minimum wage (no official minimum in Georgia, but good practice)
COMMENT ON COLUMN employees.minimum_wage_compliant IS 'Indicates if employee salary meets company minimum wage standards (Note: Georgia has no official minimum wage as of 2025)';

-- Add validation comment for leave requests
COMMENT ON TABLE leave_requests IS 'Leave requests table - Annual leave minimum is 24 working days per year according to Georgian Labor Code Article 22';

-- Create a function to check annual leave balance (24 days minimum by Georgian law)
CREATE OR REPLACE FUNCTION check_annual_leave_balance(emp_id UUID, year_to_check INTEGER DEFAULT EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER)
RETURNS TABLE (
  employee_id UUID,
  total_allocated INTEGER,
  total_used INTEGER,
  remaining INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    emp_id,
    24 AS total_allocated, -- Minimum by Georgian Labor Code
    COALESCE(SUM(
      CASE 
        WHEN lr.status = 'approved' AND lr.leave_type = 'annual'
        THEN (lr.end_date - lr.start_date + 1)
        ELSE 0
      END
    )::INTEGER, 0) AS total_used,
    (24 - COALESCE(SUM(
      CASE 
        WHEN lr.status = 'approved' AND lr.leave_type = 'annual'
        THEN (lr.end_date - lr.start_date + 1)
        ELSE 0
      END
    )::INTEGER, 0)) AS remaining
  FROM leave_requests lr
  WHERE lr.employee_id = emp_id
    AND EXTRACT(YEAR FROM lr.start_date) = year_to_check
  GROUP BY emp_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;