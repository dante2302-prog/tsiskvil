
-- Herio user credentials (one per user)
CREATE TABLE public.herio_user_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  password_encrypted text NOT NULL,
  password_iv text NOT NULL,
  herio_user_id text,
  token text,
  token_expires_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.herio_user_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own herio creds"
  ON public.herio_user_credentials FOR ALL
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_herio_creds_updated_at
  BEFORE UPDATE ON public.herio_user_credentials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Herio jobs mirror
CREATE TABLE public.herio_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  herio_job_id text NOT NULL,
  job_type text NOT NULL DEFAULT 'regular',
  title text,
  description text,
  status text NOT NULL DEFAULT 'active',
  start_date timestamptz,
  end_date timestamptz,
  location_name text,
  latitude numeric,
  longitude numeric,
  hourly_rate numeric,
  total_payment numeric,
  required_count integer DEFAULT 1,
  filled_count integer DEFAULT 0,
  vacancy_id uuid REFERENCES public.job_vacancies(id) ON DELETE SET NULL,
  raw_data jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, herio_job_id)
);

ALTER TABLE public.herio_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own herio jobs"
  ON public.herio_jobs FOR SELECT
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Users manage own herio jobs"
  ON public.herio_jobs FOR ALL
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_herio_jobs_user_id ON public.herio_jobs(user_id);
CREATE INDEX idx_herio_jobs_status ON public.herio_jobs(status);

CREATE TRIGGER update_herio_jobs_updated_at
  BEFORE UPDATE ON public.herio_jobs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Herio candidates mirror
CREATE TABLE public.herio_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  herio_candidate_id text NOT NULL,
  herio_job_id text NOT NULL,
  full_name text,
  phone text,
  photo_url text,
  status text NOT NULL DEFAULT 'applied',
  applied_at timestamptz,
  confirmed_at timestamptz,
  arrived_at timestamptz,
  rating integer,
  feedback_text text,
  raw_data jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, herio_candidate_id, herio_job_id)
);

ALTER TABLE public.herio_candidates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own herio candidates"
  ON public.herio_candidates FOR SELECT
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Users manage own herio candidates"
  ON public.herio_candidates FOR ALL
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_herio_candidates_user_id ON public.herio_candidates(user_id);
CREATE INDEX idx_herio_candidates_job ON public.herio_candidates(herio_job_id);
CREATE INDEX idx_herio_candidates_status ON public.herio_candidates(status);

CREATE TRIGGER update_herio_candidates_updated_at
  BEFORE UPDATE ON public.herio_candidates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Herio sync log (audit)
CREATE TABLE public.herio_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  endpoint text NOT NULL,
  method text NOT NULL,
  status_code integer,
  request_body jsonb,
  response_body jsonb,
  error_message text,
  duration_ms integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.herio_sync_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own herio sync log"
  ON public.herio_sync_log FOR SELECT
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert herio sync log"
  ON public.herio_sync_log FOR INSERT
  WITH CHECK (true);

CREATE INDEX idx_herio_sync_log_user_id ON public.herio_sync_log(user_id);
CREATE INDEX idx_herio_sync_log_created_at ON public.herio_sync_log(created_at DESC);
