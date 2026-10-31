-- Performance-only: wrap role/branch checks in branch_isolation policies in subqueries
-- so Postgres evaluates them once per statement (initPlan) instead of per row.
-- Logic is unchanged. Rollback: run the same loop with the replace() pairs reversed.
DO $$
DECLARE
  p record;
  q text;
  c text;
BEGIN
  FOR p IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public' AND policyname = 'branch_isolation'
  LOOP
    q := p.qual;
    c := p.with_check;
    q := replace(q, 'has_role(auth.uid(), ''hr_manager''::app_role)', '(SELECT has_role((SELECT auth.uid()), ''hr_manager''::app_role))');
    q := replace(q, 'has_role(auth.uid(), ''admin''::app_role)', '(SELECT has_role((SELECT auth.uid()), ''admin''::app_role))');
    q := replace(q, 'ANY (get_user_branches(auth.uid()))', 'ANY (ARRAY(SELECT unnest(get_user_branches((SELECT auth.uid())))))');
    IF c IS NOT NULL THEN
      c := replace(c, 'has_role(auth.uid(), ''hr_manager''::app_role)', '(SELECT has_role((SELECT auth.uid()), ''hr_manager''::app_role))');
      c := replace(c, 'has_role(auth.uid(), ''admin''::app_role)', '(SELECT has_role((SELECT auth.uid()), ''admin''::app_role))');
      c := replace(c, 'ANY (get_user_branches(auth.uid()))', 'ANY (ARRAY(SELECT unnest(get_user_branches((SELECT auth.uid())))))');
    END IF;
    IF q IS NOT NULL AND c IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I USING (%s) WITH CHECK (%s)', p.policyname, p.schemaname, p.tablename, q, c);
    ELSIF q IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I USING (%s)', p.policyname, p.schemaname, p.tablename, q);
    ELSIF c IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I WITH CHECK (%s)', p.policyname, p.schemaname, p.tablename, c);
    END IF;
  END LOOP;
END $$;