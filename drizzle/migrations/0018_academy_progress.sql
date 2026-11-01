CREATE TABLE public.academy_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  module_id text NOT NULL,
  lessons_done text[] NOT NULL DEFAULT '{}',
  quiz_score integer,
  passed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, module_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.academy_progress TO authenticated;
GRANT ALL ON public.academy_progress TO service_role;
ALTER TABLE public.academy_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own progress" ON public.academy_progress FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "hr view progress" ON public.academy_progress FOR SELECT TO authenticated
  USING ((SELECT has_role((SELECT auth.uid()), 'admin'::app_role)) OR (SELECT has_role((SELECT auth.uid()), 'hr_manager'::app_role)));