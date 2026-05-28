
-- Positions: restrict to authenticated
DROP POLICY IF EXISTS "Anyone can view active positions" ON public.positions;
CREATE POLICY "Authenticated can view active positions"
  ON public.positions FOR SELECT TO authenticated
  USING (is_active = true);

-- Job descriptions: restrict salary to admin/HR by limiting view to authenticated
DROP POLICY IF EXISTS "Anyone can view active job descriptions" ON public.job_descriptions;
DROP POLICY IF EXISTS "Anyone can view job descriptions" ON public.job_descriptions;
CREATE POLICY "Authenticated can view job descriptions"
  ON public.job_descriptions FOR SELECT TO authenticated
  USING (true);

-- Contract templates: admin/HR only
DROP POLICY IF EXISTS "Anyone can view active templates" ON public.contract_templates;
CREATE POLICY "Admin/HR can view contract templates"
  ON public.contract_templates FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Benefit plans: authenticated
DROP POLICY IF EXISTS "Anyone can view active benefit plans" ON public.benefit_plans;
CREATE POLICY "Authenticated can view active benefit plans"
  ON public.benefit_plans FOR SELECT TO authenticated
  USING (is_active = true);

-- Processing activities: admin/HR only
DROP POLICY IF EXISTS "Anyone can view active activities" ON public.processing_activities;
CREATE POLICY "Admin/HR can view processing activities"
  ON public.processing_activities FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Office locations
DROP POLICY IF EXISTS "Anyone can view office locations" ON public.office_locations;
CREATE POLICY "Authenticated can view office locations"
  ON public.office_locations FOR SELECT TO authenticated
  USING (true);

-- Knowledge base
DROP POLICY IF EXISTS "Anyone can read active knowledge base" ON public.knowledge_base;
CREATE POLICY "Authenticated can read active knowledge base"
  ON public.knowledge_base FOR SELECT TO authenticated
  USING (is_active = true);

-- Objectives & key results
DROP POLICY IF EXISTS "Anyone can view objectives" ON public.objectives;
CREATE POLICY "Authenticated can view objectives"
  ON public.objectives FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Anyone can view key results" ON public.key_results;
CREATE POLICY "Authenticated can view key results"
  ON public.key_results FOR SELECT TO authenticated USING (true);

-- Departments
DROP POLICY IF EXISTS "Anyone can view active departments" ON public.departments;

-- Events
DROP POLICY IF EXISTS "Users can view all events" ON public.events;
CREATE POLICY "Authenticated can view events"
  ON public.events FOR SELECT TO authenticated USING (true);

-- Wellness surveys
DROP POLICY IF EXISTS "Employees view active surveys" ON public.wellness_surveys;
CREATE POLICY "Authenticated can view active surveys"
  ON public.wellness_surveys FOR SELECT TO authenticated
  USING (is_active = true);

-- Document templates: admin/HR only
DROP POLICY IF EXISTS "Anyone can view active templates" ON public.document_templates;
CREATE POLICY "Admin/HR can view document templates"
  ON public.document_templates FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));
