CREATE TABLE public.enterprise_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT ARRAY['read'],
  created_by uuid,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.enterprise_api_keys TO authenticated;
GRANT ALL ON public.enterprise_api_keys TO service_role;
ALTER TABLE public.enterprise_api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins manage api keys" ON public.enterprise_api_keys FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.enterprise_sync_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid,
  method text NOT NULL,
  resource text NOT NULL,
  status_code int NOT NULL,
  records int NOT NULL DEFAULT 0,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.enterprise_sync_log TO authenticated;
GRANT ALL ON public.enterprise_sync_log TO service_role;
ALTER TABLE public.enterprise_sync_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read sync log" ON public.enterprise_sync_log FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin'));