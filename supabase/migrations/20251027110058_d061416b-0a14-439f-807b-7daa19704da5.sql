-- Fix RLS policies for employee_history table
DROP POLICY IF EXISTS "Employees can view their own history" ON employee_history;

CREATE POLICY "Employees and managers can view history"
ON employee_history
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  is_manager_of_employee(auth.uid(), employee_id)
);

-- Fix RLS policies for employee_evaluations table
DROP POLICY IF EXISTS "Employees can view own evaluations" ON employee_evaluations;

CREATE POLICY "Employees and managers can view evaluations"
ON employee_evaluations
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'hr_manager'::app_role) OR
  is_manager_of_employee(auth.uid(), employee_id)
);