ALTER TABLE public.support_tickets ADD COLUMN IF NOT EXISTS created_by_email text;

UPDATE public.support_tickets t
SET created_by_email = t.created_by,
    created_by = (SELECT u.id::text FROM auth.users u WHERE lower(u.email) = lower(t.created_by))
WHERE t.created_by LIKE '%@%'
  AND (SELECT count(*) FROM auth.users u WHERE lower(u.email) = lower(t.created_by)) = 1;

DROP POLICY IF EXISTS "Admins can create tickets" ON public.support_tickets;
DROP POLICY IF EXISTS "Authenticated users can create tickets" ON public.support_tickets;
CREATE POLICY "Users create tickets as themselves" ON public.support_tickets
FOR INSERT TO authenticated
WITH CHECK (created_by = (SELECT auth.uid())::text);

CREATE OR REPLACE FUNCTION public.guard_support_ticket_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' OR
     public.has_role(auth.uid(), 'admin'::public.app_role) OR
     public.has_role(auth.uid(), 'hr_manager'::public.app_role) THEN
    RETURN NEW;
  END IF;
  IF auth.uid() IS NULL OR OLD.created_by IS DISTINCT FROM auth.uid()::text THEN
    RAISE EXCEPTION 'Ticket update is not permitted' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - ARRAY['title','description','updated_at']) IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['title','description','updated_at']) THEN
    RAISE EXCEPTION 'Only title and description can be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_support_ticket_update() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_support_ticket_update BEFORE UPDATE ON public.support_tickets
FOR EACH ROW EXECUTE FUNCTION public.guard_support_ticket_update();

COMMENT ON COLUMN public.support_tickets.created_by IS 'Verified auth user UUID as text; never an email address.';
COMMENT ON COLUMN public.support_tickets.created_by_email IS 'Display-only contact email; never used to authorize ticket access.';