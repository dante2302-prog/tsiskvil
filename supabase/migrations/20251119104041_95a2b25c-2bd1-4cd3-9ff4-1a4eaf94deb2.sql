-- Allow deleting employees by relaxing FK on wellness_survey_responses.employee_id
ALTER TABLE public.wellness_survey_responses
  DROP CONSTRAINT IF EXISTS wellness_survey_responses_employee_id_fkey;

ALTER TABLE public.wellness_survey_responses
  ADD CONSTRAINT wellness_survey_responses_employee_id_fkey
  FOREIGN KEY (employee_id)
  REFERENCES public.employees(id)
  ON DELETE SET NULL;