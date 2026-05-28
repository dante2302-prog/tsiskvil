
-- 1. WORKFLOW BUILDER
CREATE TABLE public.workflows (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  trigger_type TEXT NOT NULL DEFAULT 'manual',
  trigger_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  schedule_cron TEXT,
  graph JSONB NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workflows TO authenticated;
GRANT ALL ON public.workflows TO service_role;
ALTER TABLE public.workflows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wf_read" ON public.workflows FOR SELECT TO authenticated USING (true);
CREATE POLICY "wf_write" ON public.workflows FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE TABLE public.workflow_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  workflow_id UUID NOT NULL REFERENCES public.workflows(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'running',
  context JSONB NOT NULL DEFAULT '{}'::jsonb,
  logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  error TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  triggered_by UUID
);
GRANT SELECT, INSERT, UPDATE ON public.workflow_runs TO authenticated;
GRANT ALL ON public.workflow_runs TO service_role;
ALTER TABLE public.workflow_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "wfr_read" ON public.workflow_runs FOR SELECT TO authenticated USING (true);
CREATE POLICY "wfr_write" ON public.workflow_runs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE INDEX idx_workflow_runs_workflow ON public.workflow_runs(workflow_id, started_at DESC);

-- 2. APPROVALS
CREATE TABLE public.approval_chains (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  module TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.approval_chains TO authenticated;
GRANT ALL ON public.approval_chains TO service_role;
ALTER TABLE public.approval_chains ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ac_read" ON public.approval_chains FOR SELECT TO authenticated USING (true);
CREATE POLICY "ac_write" ON public.approval_chains FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE TABLE public.approval_chain_steps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chain_id UUID NOT NULL REFERENCES public.approval_chains(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  approver_type TEXT NOT NULL,
  approver_role TEXT,
  approver_user_id UUID,
  min_amount NUMERIC,
  max_amount NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.approval_chain_steps TO authenticated;
GRANT ALL ON public.approval_chain_steps TO service_role;
ALTER TABLE public.approval_chain_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "acs_read" ON public.approval_chain_steps FOR SELECT TO authenticated USING (true);
CREATE POLICY "acs_write" ON public.approval_chain_steps FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE INDEX idx_chain_steps_chain ON public.approval_chain_steps(chain_id, step_order);

CREATE TABLE public.approval_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  chain_id UUID NOT NULL REFERENCES public.approval_chains(id),
  module TEXT NOT NULL,
  reference_table TEXT,
  reference_id UUID,
  requested_by UUID NOT NULL,
  amount NUMERIC,
  current_step INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.approval_requests TO authenticated;
GRANT ALL ON public.approval_requests TO service_role;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ar_read" ON public.approval_requests FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE POLICY "ar_insert" ON public.approval_requests FOR INSERT TO authenticated WITH CHECK (requested_by = auth.uid());
CREATE POLICY "ar_update" ON public.approval_requests FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE INDEX idx_approval_requests_status ON public.approval_requests(status, current_step);

CREATE TABLE public.approval_step_decisions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES public.approval_requests(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  approver_id UUID NOT NULL,
  decision TEXT NOT NULL,
  comment TEXT,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.approval_step_decisions TO authenticated;
GRANT ALL ON public.approval_step_decisions TO service_role;
ALTER TABLE public.approval_step_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "asd_read" ON public.approval_step_decisions FOR SELECT TO authenticated
  USING (approver_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.approval_requests r WHERE r.id = request_id AND r.requested_by = auth.uid())
    OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE POLICY "asd_insert" ON public.approval_step_decisions FOR INSERT TO authenticated WITH CHECK (approver_id = auth.uid());

-- 3. OFFBOARDING
CREATE TABLE public.offboarding_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offboarding_templates TO authenticated;
GRANT ALL ON public.offboarding_templates TO service_role;
ALTER TABLE public.offboarding_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ot_read" ON public.offboarding_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY "ot_write" ON public.offboarding_templates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE TABLE public.offboarding_processes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL,
  user_id UUID,
  last_day DATE NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'in_progress',
  template_id UUID REFERENCES public.offboarding_templates(id),
  notes TEXT,
  created_by UUID,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offboarding_processes TO authenticated;
GRANT ALL ON public.offboarding_processes TO service_role;
ALTER TABLE public.offboarding_processes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "op_read" ON public.offboarding_processes FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE POLICY "op_write" ON public.offboarding_processes FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));

CREATE TABLE public.offboarding_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  process_id UUID NOT NULL REFERENCES public.offboarding_processes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  assignee_id UUID,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'pending',
  completed_at TIMESTAMPTZ,
  completed_by UUID,
  notes TEXT,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.offboarding_tasks TO authenticated;
GRANT ALL ON public.offboarding_tasks TO service_role;
ALTER TABLE public.offboarding_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "obt_read" ON public.offboarding_tasks FOR SELECT TO authenticated
  USING (assignee_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.offboarding_processes p WHERE p.id = process_id
      AND (p.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))));
CREATE POLICY "obt_update" ON public.offboarding_tasks FOR UPDATE TO authenticated
  USING (assignee_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE POLICY "obt_insert" ON public.offboarding_tasks FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE POLICY "obt_delete" ON public.offboarding_tasks FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE INDEX idx_offb_tasks_process ON public.offboarding_tasks(process_id, order_index);

-- 4. CAREER
CREATE TABLE public.career_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL,
  user_id UUID,
  event_type TEXT NOT NULL,
  event_date DATE NOT NULL,
  position_title TEXT,
  department_id UUID,
  department_name TEXT,
  salary NUMERIC,
  previous_salary NUMERIC,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.career_events TO authenticated;
GRANT ALL ON public.career_events TO service_role;
ALTER TABLE public.career_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ce_read" ON public.career_events FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE POLICY "ce_write" ON public.career_events FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'))
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager'));
CREATE INDEX idx_career_events_employee ON public.career_events(employee_id, event_date DESC);

-- Triggers
CREATE TRIGGER trg_workflows_updated BEFORE UPDATE ON public.workflows FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_approval_chains_updated BEFORE UPDATE ON public.approval_chains FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_approval_requests_updated BEFORE UPDATE ON public.approval_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_offb_processes_updated BEFORE UPDATE ON public.offboarding_processes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
