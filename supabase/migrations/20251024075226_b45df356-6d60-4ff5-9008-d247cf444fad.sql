-- Create employee evaluations table
CREATE TABLE IF NOT EXISTS employee_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  evaluator_id UUID NOT NULL,
  evaluation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  overall_rating INTEGER CHECK (overall_rating >= 1 AND overall_rating <= 5),
  performance_rating INTEGER CHECK (performance_rating >= 1 AND performance_rating <= 5),
  teamwork_rating INTEGER CHECK (teamwork_rating >= 1 AND teamwork_rating <= 5),
  communication_rating INTEGER CHECK (communication_rating >= 1 AND communication_rating <= 5),
  leadership_rating INTEGER CHECK (leadership_rating >= 1 AND leadership_rating <= 5),
  strengths TEXT,
  areas_for_improvement TEXT,
  goals TEXT,
  comments TEXT,
  status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'acknowledged')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE employee_evaluations ENABLE ROW LEVEL SECURITY;

-- HR and admins can view and manage all evaluations
CREATE POLICY "HR and admins can manage all evaluations"
ON employee_evaluations
FOR ALL
USING (
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'hr_manager')
);

-- Managers can view and create evaluations for their team members
CREATE POLICY "Managers can manage team evaluations"
ON employee_evaluations
FOR ALL
USING (
  is_manager_of_employee(auth.uid(), employee_id)
);

-- Employees can view their own evaluations
CREATE POLICY "Employees can view own evaluations"
ON employee_evaluations
FOR SELECT
USING (
  employee_id IN (
    SELECT id FROM employees 
    WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_employee_evaluations_updated_at
BEFORE UPDATE ON employee_evaluations
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE employee_evaluations IS 'Employee performance evaluations';
COMMENT ON COLUMN employee_evaluations.overall_rating IS 'Overall performance rating 1-5';
COMMENT ON COLUMN employee_evaluations.status IS 'Evaluation status: draft, submitted, or acknowledged';