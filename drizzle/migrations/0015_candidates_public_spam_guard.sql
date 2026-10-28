CREATE OR REPLACE FUNCTION public.guard_public_candidate_insert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    IF length(coalesce(NEW.full_name,'')) > 100 OR length(coalesce(NEW.email,'')) > 255
       OR length(coalesce(NEW.phone,'')) > 20 OR length(coalesce(NEW.cover_letter,'')) > 3000 THEN
      RAISE EXCEPTION 'invalid_application';
    END IF;
    IF EXISTS (SELECT 1 FROM public.candidates c
               WHERE lower(c.email) = lower(NEW.email)
                 AND c.vacancy_id IS NOT DISTINCT FROM NEW.vacancy_id
                 AND c.created_at > now() - interval '24 hours') THEN
      RAISE EXCEPTION 'duplicate_application';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_public_candidate_insert ON public.candidates;
CREATE TRIGGER trg_guard_public_candidate_insert BEFORE INSERT ON public.candidates
FOR EACH ROW EXECUTE FUNCTION public.guard_public_candidate_insert();