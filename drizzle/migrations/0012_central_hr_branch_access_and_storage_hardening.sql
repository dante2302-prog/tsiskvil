-- 1) Central HR (hr_manager) gets cross-branch access in every restrictive branch_isolation policy.
--    Branch managers and employees keep their existing branch scope; admin unchanged.
DO $$
DECLARE r record; new_qual text; new_check text;
BEGIN
  FOR r IN
    SELECT tablename, qual, with_check FROM pg_policies
    WHERE schemaname = 'public' AND policyname = 'branch_isolation' AND permissive = 'RESTRICTIVE'
      AND qual NOT ILIKE '%hr_manager%'
  LOOP
    new_qual := format('(public.has_role(auth.uid(), %L::public.app_role) OR (%s))', 'hr_manager', r.qual);
    new_check := CASE WHEN r.with_check IS NULL THEN NULL
      ELSE format('(public.has_role(auth.uid(), %L::public.app_role) OR (%s))', 'hr_manager', r.with_check) END;
    EXECUTE format('DROP POLICY branch_isolation ON public.%I', r.tablename);
    IF new_check IS NULL THEN
      EXECUTE format('CREATE POLICY branch_isolation ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING %s', r.tablename, new_qual);
    ELSE
      EXECUTE format('CREATE POLICY branch_isolation ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING %s WITH CHECK %s', r.tablename, new_qual, new_check);
    END IF;
  END LOOP;
END $$;

-- 2) Candidate photos are recruitment data: only admin / HR / department managers may view them.
DROP POLICY IF EXISTS "Authenticated users can view candidate photos" ON storage.objects;
CREATE POLICY "Recruiters can view candidate photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'candidate-photos' AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
    OR public.has_role(auth.uid(), 'department_manager'::public.app_role)));

-- 3) Users cannot approve their own approval requests.
CREATE OR REPLACE FUNCTION public.prevent_self_approval()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.approval_requests r WHERE r.id = NEW.request_id AND r.requested_by = NEW.approver_id) THEN
    RAISE EXCEPTION 'Self-approval is not allowed';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_prevent_self_approval ON public.approval_step_decisions;
CREATE TRIGGER trg_prevent_self_approval BEFORE INSERT OR UPDATE ON public.approval_step_decisions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_approval();