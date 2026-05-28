-- Sync mapping for jobs pushed to Talent Navigator (jobs.talentos.ge)
CREATE TABLE IF NOT EXISTS public.tn_job_sync (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vacancy_id UUID NOT NULL REFERENCES public.job_vacancies(id) ON DELETE CASCADE,
  external_job_id UUID NOT NULL,
  external_company_id UUID,
  status TEXT NOT NULL DEFAULT 'synced',
  last_pushed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(vacancy_id),
  UNIQUE(external_job_id)
);

ALTER TABLE public.tn_job_sync ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR view tn_job_sync"
ON public.tn_job_sync FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR manage tn_job_sync"
ON public.tn_job_sync FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE INDEX idx_tn_job_sync_vacancy ON public.tn_job_sync(vacancy_id);
CREATE INDEX idx_tn_job_sync_external ON public.tn_job_sync(external_job_id);

-- Mirror of applications pulled from Talent Navigator
CREATE TABLE IF NOT EXISTS public.tn_application_sync (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_application_id UUID NOT NULL UNIQUE,
  external_job_id UUID NOT NULL,
  vacancy_id UUID REFERENCES public.job_vacancies(id) ON DELETE SET NULL,
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE SET NULL,
  external_candidate_user_id UUID,
  candidate_full_name TEXT,
  candidate_email TEXT,
  candidate_phone TEXT,
  cv_file_path TEXT,
  cover_note TEXT,
  match_score NUMERIC,
  match_breakdown JSONB,
  status TEXT NOT NULL DEFAULT 'applied',
  last_pulled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  raw_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tn_application_sync ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR view tn_application_sync"
ON public.tn_application_sync FOR SELECT TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR manage tn_application_sync"
ON public.tn_application_sync FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE INDEX idx_tn_app_sync_external_job ON public.tn_application_sync(external_job_id);
CREATE INDEX idx_tn_app_sync_vacancy ON public.tn_application_sync(vacancy_id);

-- Updated-at triggers
CREATE TRIGGER trg_tn_job_sync_updated_at BEFORE UPDATE ON public.tn_job_sync
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER trg_tn_app_sync_updated_at BEFORE UPDATE ON public.tn_application_sync
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();