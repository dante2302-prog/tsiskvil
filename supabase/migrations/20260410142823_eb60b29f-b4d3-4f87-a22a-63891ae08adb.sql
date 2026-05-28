
-- 1. FIX: data_classifications — restrict to admin/HR only
DROP POLICY IF EXISTS "Anyone can view data classifications" ON public.data_classifications;
DROP POLICY IF EXISTS "Data classifications are publicly readable" ON public.data_classifications;
DROP POLICY IF EXISTS "Public can view data classifications" ON public.data_classifications;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN 
    SELECT policyname FROM pg_policies 
    WHERE tablename = 'data_classifications' AND schemaname = 'public' AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.data_classifications', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Only admin or HR can view data classifications"
ON public.data_classifications
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR public.has_role(auth.uid(), 'hr_manager'::app_role)
);

-- 2. FIX: Realtime — remove sensitive tables from publication
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'security_events', 'location_alerts', 'leave_requests', 'attendance',
    'audit_logs', 'login_history', 'sensitive_data_access_log', 
    'password_history', 'account_lockouts'
  ]
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_publication_tables 
      WHERE pubname = 'supabase_realtime' AND tablename = tbl AND schemaname = 'public'
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime DROP TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
