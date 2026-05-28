-- Allow deleting employees by relaxing FK on employee_feedback.employee_id
ALTER TABLE public.employee_feedback
  DROP CONSTRAINT IF EXISTS employee_feedback_employee_id_fkey;

ALTER TABLE public.employee_feedback
  ADD CONSTRAINT employee_feedback_employee_id_fkey
  FOREIGN KEY (employee_id)
  REFERENCES public.employees(id)
  ON DELETE SET NULL;