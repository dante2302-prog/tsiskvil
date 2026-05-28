-- Fix recognitions: Users should create recognitions from themselves (correct column name)
DROP POLICY IF EXISTS "Authenticated users can create recognitions from themselves" ON public.recognitions;
CREATE POLICY "Authenticated users can create recognitions from themselves"
ON public.recognitions
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND 
  recognizer_id = get_current_employee_id()
);