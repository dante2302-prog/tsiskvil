
-- Add external_talentos_id to job_vacancies for sync tracking
ALTER TABLE public.job_vacancies
ADD COLUMN IF NOT EXISTS external_talentos_id TEXT,
ADD COLUMN IF NOT EXISTS talentos_sync_status TEXT DEFAULT NULL,
ADD COLUMN IF NOT EXISTS talentos_synced_at TIMESTAMPTZ DEFAULT NULL,
ADD COLUMN IF NOT EXISTS talentos_sync_error TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_job_vacancies_external_talentos_id
  ON public.job_vacancies(external_talentos_id);

-- Track inbound webhook events from jobs.talentos.ge
CREATE TABLE IF NOT EXISTS public.talentos_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  external_application_id TEXT,
  external_job_id TEXT,
  vacancy_id UUID REFERENCES public.job_vacancies(id) ON DELETE SET NULL,
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE SET NULL,
  payload JSONB NOT NULL,
  signature_valid BOOLEAN DEFAULT false,
  processed BOOLEAN DEFAULT false,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_talentos_webhook_events_external_app
  ON public.talentos_webhook_events(external_application_id);
CREATE INDEX IF NOT EXISTS idx_talentos_webhook_events_created
  ON public.talentos_webhook_events(created_at DESC);

ALTER TABLE public.talentos_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can view talentos webhook events"
  ON public.talentos_webhook_events
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Add external source tracking to candidates table (if not exists)
ALTER TABLE public.candidates
ADD COLUMN IF NOT EXISTS external_application_id TEXT,
ADD COLUMN IF NOT EXISTS external_source TEXT,
ADD COLUMN IF NOT EXISTS external_match_score NUMERIC;

CREATE UNIQUE INDEX IF NOT EXISTS idx_candidates_external_application_id
  ON public.candidates(external_application_id)
  WHERE external_application_id IS NOT NULL;
