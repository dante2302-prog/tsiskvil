ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS hourly_rate_method text NOT NULL DEFAULT 'fixed_160';
ALTER TABLE public.companies DROP CONSTRAINT IF EXISTS companies_hourly_rate_method_chk;
ALTER TABLE public.companies ADD CONSTRAINT companies_hourly_rate_method_chk CHECK (hourly_rate_method IN ('fixed_160','calendar_month'));

CREATE OR REPLACE FUNCTION public.companies_rate_method_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.hourly_rate_method IS DISTINCT FROM OLD.hourly_rate_method THEN
    INSERT INTO public.audit_logs(user_id, action_type, resource_type, resource_id, before_state, after_state, status, risk_level)
    VALUES (auth.uid(), 'hourly_rate_method_change', 'companies', NEW.id,
      jsonb_build_object('hourly_rate_method', OLD.hourly_rate_method),
      jsonb_build_object('hourly_rate_method', NEW.hourly_rate_method), 'success', 'high');
  END IF;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.companies_rate_method_audit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS companies_rate_method_audit_trg ON public.companies;
CREATE TRIGGER companies_rate_method_audit_trg AFTER UPDATE ON public.companies
FOR EACH ROW EXECUTE FUNCTION public.companies_rate_method_audit();