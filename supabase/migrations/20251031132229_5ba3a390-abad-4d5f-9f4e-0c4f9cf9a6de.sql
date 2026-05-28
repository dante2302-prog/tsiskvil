-- ISO/IEC 27001: Audit Logging System
CREATE TABLE public.audit_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL, -- 'create', 'read', 'update', 'delete', 'login', 'logout', 'export', 'import'
  resource_type TEXT NOT NULL, -- 'employee', 'payroll', 'document', 'leave_request', etc.
  resource_id UUID,
  details JSONB,
  ip_address TEXT,
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'success', -- 'success', 'failed', 'blocked'
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_action_type ON public.audit_logs(action_type);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_resource ON public.audit_logs(resource_type, resource_id);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all audit logs"
ON public.audit_logs
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "System can insert audit logs"
ON public.audit_logs
FOR INSERT
WITH CHECK (true);

-- ISO/IEC 27001: Security Incident Management
CREATE TABLE public.security_incidents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  incident_type TEXT NOT NULL, -- 'unauthorized_access', 'data_breach', 'malware', 'phishing', 'policy_violation', 'other'
  severity TEXT NOT NULL, -- 'low', 'medium', 'high', 'critical'
  status TEXT NOT NULL DEFAULT 'open', -- 'open', 'investigating', 'resolved', 'closed'
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  affected_systems TEXT[],
  affected_users UUID[],
  detected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reported_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolution_notes TEXT,
  root_cause TEXT,
  corrective_actions TEXT,
  preventive_actions TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_security_incidents_status ON public.security_incidents(status);
CREATE INDEX idx_security_incidents_severity ON public.security_incidents(severity);
CREATE INDEX idx_security_incidents_detected_at ON public.security_incidents(detected_at DESC);

ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage security incidents"
ON public.security_incidents
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can report security incidents"
ON public.security_incidents
FOR INSERT
WITH CHECK (auth.uid() = reported_by);

CREATE POLICY "Assigned users can view their incidents"
ON public.security_incidents
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  auth.uid() = assigned_to OR 
  auth.uid() = reported_by
);

-- ISO/IEC 27018: Data Retention Policies
CREATE TABLE public.data_retention_policies (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  policy_name TEXT NOT NULL,
  data_category TEXT NOT NULL, -- 'employee_data', 'payroll', 'documents', 'audit_logs', 'attendance', etc.
  retention_period_days INTEGER NOT NULL,
  deletion_method TEXT NOT NULL DEFAULT 'soft_delete', -- 'soft_delete', 'hard_delete', 'archive'
  is_active BOOLEAN NOT NULL DEFAULT true,
  legal_basis TEXT, -- GDPR legal basis
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.data_retention_policies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage retention policies"
ON public.data_retention_policies
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view active policies"
ON public.data_retention_policies
FOR SELECT
USING (is_active = true);

-- ISO/IEC 27018: User Consent Management (GDPR)
CREATE TABLE public.user_consents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL, -- 'data_processing', 'marketing', 'analytics', 'third_party_sharing'
  consent_given BOOLEAN NOT NULL DEFAULT false,
  consent_text TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  given_at TIMESTAMP WITH TIME ZONE,
  withdrawn_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_consents_user_id ON public.user_consents(user_id);
CREATE INDEX idx_user_consents_type ON public.user_consents(consent_type);

ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own consents"
ON public.user_consents
FOR SELECT
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can manage their own consents"
ON public.user_consents
FOR ALL
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all consents"
ON public.user_consents
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- ISO/IEC 27001: Compliance Reports
CREATE TABLE public.compliance_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  report_type TEXT NOT NULL, -- 'iso_27001', 'iso_27017', 'iso_27018', 'gdpr', 'audit'
  report_period_start DATE NOT NULL,
  report_period_end DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'in_review', 'approved', 'published'
  findings JSONB, -- Compliance findings and metrics
  recommendations TEXT,
  generated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMP WITH TIME ZONE,
  file_path TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_compliance_reports_type ON public.compliance_reports(report_type);
CREATE INDEX idx_compliance_reports_period ON public.compliance_reports(report_period_start, report_period_end);

ALTER TABLE public.compliance_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage compliance reports"
ON public.compliance_reports
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- ISO/IEC 27017: Data Classification
CREATE TABLE public.data_classifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  table_name TEXT NOT NULL,
  column_name TEXT NOT NULL,
  classification_level TEXT NOT NULL, -- 'public', 'internal', 'confidential', 'restricted'
  sensitivity_reason TEXT,
  encryption_required BOOLEAN NOT NULL DEFAULT false,
  access_control_level TEXT NOT NULL DEFAULT 'standard', -- 'standard', 'elevated', 'restricted'
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(table_name, column_name)
);

ALTER TABLE public.data_classifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage data classifications"
ON public.data_classifications
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anyone can view classifications"
ON public.data_classifications
FOR SELECT
USING (true);

-- Insert default data classifications for sensitive fields
INSERT INTO public.data_classifications (table_name, column_name, classification_level, sensitivity_reason, encryption_required, access_control_level) VALUES
('employees', 'email', 'confidential', 'Personal contact information', true, 'standard'),
('employees', 'phone', 'confidential', 'Personal contact information', true, 'standard'),
('employees', 'salary', 'restricted', 'Financial information', true, 'elevated'),
('employees', 'date_of_birth', 'confidential', 'Personal identification data', true, 'standard'),
('payroll', 'base_salary', 'restricted', 'Financial information', true, 'elevated'),
('payroll', 'bonuses', 'restricted', 'Financial information', true, 'elevated'),
('payroll', 'net_salary', 'restricted', 'Financial information', true, 'elevated'),
('documents', 'file_path', 'confidential', 'Document storage location', true, 'standard'),
('user_consents', 'ip_address', 'confidential', 'Personal tracking data', true, 'standard'),
('audit_logs', 'ip_address', 'confidential', 'User tracking data', true, 'elevated');

-- Create trigger for updating updated_at
CREATE TRIGGER update_security_incidents_updated_at
BEFORE UPDATE ON public.security_incidents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_data_retention_policies_updated_at
BEFORE UPDATE ON public.data_retention_policies
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_user_consents_updated_at
BEFORE UPDATE ON public.user_consents
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_compliance_reports_updated_at
BEFORE UPDATE ON public.compliance_reports
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_data_classifications_updated_at
BEFORE UPDATE ON public.data_classifications
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();