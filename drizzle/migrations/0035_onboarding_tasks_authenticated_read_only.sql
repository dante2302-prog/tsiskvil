DROP POLICY IF EXISTS "Anyone can view onboarding tasks" ON public.onboarding_tasks;
CREATE POLICY "Authenticated can view onboarding tasks"
ON public.onboarding_tasks
FOR SELECT
TO authenticated
USING (true);