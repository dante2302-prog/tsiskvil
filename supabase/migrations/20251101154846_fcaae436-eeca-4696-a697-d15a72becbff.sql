-- საქართველოს კანონი "პერსონალურ მონაცემთა დაცვის შესახებ" (GDPR-ის მსგავსი)
-- Personal Data Protection Law of Georgia compliance tables

-- 1. მონაცემთა დამუშავების აქტივობების რეესტრი (Record of Processing Activities)
CREATE TABLE IF NOT EXISTS public.processing_activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_name TEXT NOT NULL,
  activity_name_ka TEXT,
  purpose TEXT NOT NULL,
  legal_basis TEXT NOT NULL, -- consent, contract, legal_obligation, vital_interests, public_task, legitimate_interests
  data_categories TEXT[] NOT NULL, -- personal_identifiable, sensitive, financial, health, etc.
  data_subjects TEXT[] NOT NULL, -- employees, customers, candidates, etc.
  recipients TEXT[], -- who receives the data
  third_country_transfers BOOLEAN NOT NULL DEFAULT false,
  safeguards TEXT, -- for international transfers
  retention_period TEXT NOT NULL,
  security_measures TEXT NOT NULL,
  responsible_person UUID,
  dpo_involved BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.processing_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage processing activities"
ON public.processing_activities
FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view active activities"
ON public.processing_activities
FOR SELECT
USING (is_active = true);

-- 2. მონაცემთა სუბიექტების უფლებების მოთხოვნები (Data Subject Rights Requests)
CREATE TABLE IF NOT EXISTS public.dsr_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  request_type TEXT NOT NULL, -- access, rectification, erasure, restriction, portability, objection, automated_decision
  request_type_ka TEXT, -- წვდომა, შესწორება, წაშლა, შეზღუდვა, გადატანა, წინააღმდეგობა
  user_id UUID,
  requester_email TEXT NOT NULL,
  requester_name TEXT NOT NULL,
  subject_details JSONB,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, in_progress, completed, rejected
  priority TEXT NOT NULL DEFAULT 'normal', -- low, normal, high, urgent
  request_details TEXT NOT NULL,
  response TEXT,
  response_date TIMESTAMP WITH TIME ZONE,
  deadline TIMESTAMP WITH TIME ZONE NOT NULL, -- must respond within 30 days
  assigned_to UUID,
  verification_status TEXT NOT NULL DEFAULT 'pending', -- pending, verified, failed
  verification_method TEXT,
  actions_taken JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.dsr_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage DSR requests"
ON public.dsr_requests
FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

CREATE POLICY "Users can create DSR requests"
ON public.dsr_requests
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can view their own requests"
ON public.dsr_requests
FOR SELECT
USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- 3. მონაცემთა დაცვის შეფასება (Data Protection Impact Assessment - DPIA)
CREATE TABLE IF NOT EXISTS public.dpia_assessments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  assessment_name TEXT NOT NULL,
  processing_activity_id UUID REFERENCES public.processing_activities(id),
  necessity_justification TEXT NOT NULL,
  proportionality_assessment TEXT NOT NULL,
  risk_level TEXT NOT NULL, -- low, medium, high, very_high
  identified_risks JSONB NOT NULL,
  mitigation_measures JSONB NOT NULL,
  residual_risk_level TEXT NOT NULL,
  consultation_required BOOLEAN NOT NULL DEFAULT false,
  dpo_consulted BOOLEAN NOT NULL DEFAULT false,
  dpo_opinion TEXT,
  supervisory_authority_consulted BOOLEAN NOT NULL DEFAULT false,
  authority_opinion TEXT,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, in_review, approved, rejected
  assessed_by UUID,
  reviewed_by UUID,
  approved_by UUID,
  approved_at TIMESTAMP WITH TIME ZONE,
  next_review_date DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.dpia_assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage DPIA assessments"
ON public.dpia_assessments
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- 4. მონაცემთა დარღვევების რეესტრი (Data Breach Register)
CREATE TABLE IF NOT EXISTS public.data_breaches (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  breach_type TEXT NOT NULL, -- unauthorized_access, data_loss, data_theft, accidental_disclosure, ransomware, etc.
  severity TEXT NOT NULL, -- low, medium, high, critical
  status TEXT NOT NULL DEFAULT 'investigating', -- investigating, contained, remediated, closed
  discovery_date TIMESTAMP WITH TIME ZONE NOT NULL,
  occurrence_date TIMESTAMP WITH TIME ZONE,
  description TEXT NOT NULL,
  affected_data_categories TEXT[] NOT NULL,
  number_of_affected_individuals INTEGER,
  affected_individuals_notified BOOLEAN NOT NULL DEFAULT false,
  notification_date TIMESTAMP WITH TIME ZONE,
  supervisory_authority_notified BOOLEAN NOT NULL DEFAULT false,
  authority_notification_date TIMESTAMP WITH TIME ZONE,
  notification_deadline TIMESTAMP WITH TIME ZONE, -- 72 hours from discovery
  likely_consequences TEXT,
  measures_taken TEXT,
  preventive_measures TEXT,
  root_cause TEXT,
  discovered_by UUID,
  investigated_by UUID,
  dpo_notified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.data_breaches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage data breaches"
ON public.data_breaches
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- 5. უფლებამოსილი პირის (DPO) აქტივობები
CREATE TABLE IF NOT EXISTS public.dpo_activities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  activity_type TEXT NOT NULL, -- consultation, training, audit, policy_review, complaint_handling, etc.
  activity_date DATE NOT NULL,
  description TEXT NOT NULL,
  participants TEXT[],
  outcomes TEXT,
  recommendations TEXT,
  follow_up_required BOOLEAN NOT NULL DEFAULT false,
  follow_up_date DATE,
  status TEXT NOT NULL DEFAULT 'completed',
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.dpo_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage DPO activities"
ON public.dpo_activities
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- 6. მონაცემთა დამუშავების ხელშეკრულებები (Data Processing Agreements)
CREATE TABLE IF NOT EXISTS public.data_processing_agreements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  processor_name TEXT NOT NULL,
  processor_contact TEXT NOT NULL,
  processor_type TEXT NOT NULL, -- internal, external
  processing_purpose TEXT NOT NULL,
  data_categories TEXT[] NOT NULL,
  security_measures TEXT NOT NULL,
  sub_processors TEXT[],
  agreement_date DATE NOT NULL,
  expiry_date DATE,
  status TEXT NOT NULL DEFAULT 'active', -- active, expired, terminated
  contract_file_path TEXT,
  last_audit_date DATE,
  next_audit_date DATE,
  compliance_status TEXT NOT NULL DEFAULT 'compliant',
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.data_processing_agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage DPA"
ON public.data_processing_agreements
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- 7. შესაბამისობის მონიტორინგი
CREATE TABLE IF NOT EXISTS public.compliance_monitoring (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  monitoring_date DATE NOT NULL,
  compliance_area TEXT NOT NULL, -- consent_management, data_security, rights_management, etc.
  compliance_status TEXT NOT NULL, -- compliant, partially_compliant, non_compliant
  findings TEXT,
  recommendations TEXT,
  action_items JSONB,
  responsible_person UUID,
  deadline DATE,
  completed BOOLEAN NOT NULL DEFAULT false,
  completion_date DATE,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.compliance_monitoring ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage compliance monitoring"
ON public.compliance_monitoring
FOR ALL
USING (has_role(auth.uid(), 'admin'));

-- Update triggers for all tables
CREATE TRIGGER update_processing_activities_updated_at
BEFORE UPDATE ON public.processing_activities
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_dsr_requests_updated_at
BEFORE UPDATE ON public.dsr_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_dpia_assessments_updated_at
BEFORE UPDATE ON public.dpia_assessments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_data_breaches_updated_at
BEFORE UPDATE ON public.data_breaches
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_dpo_activities_updated_at
BEFORE UPDATE ON public.dpo_activities
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_data_processing_agreements_updated_at
BEFORE UPDATE ON public.data_processing_agreements
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_compliance_monitoring_updated_at
BEFORE UPDATE ON public.compliance_monitoring
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- სისტემის უსაფრთხოების დამატებითი პოლიტიკები
-- Update user_consents table to include more fields for Georgian law compliance
ALTER TABLE public.user_consents ADD COLUMN IF NOT EXISTS consent_language TEXT DEFAULT 'ka';
ALTER TABLE public.user_consents ADD COLUMN IF NOT EXISTS consent_method TEXT; -- online, written, verbal
ALTER TABLE public.user_consents ADD COLUMN IF NOT EXISTS data_categories TEXT[];
ALTER TABLE public.user_consents ADD COLUMN IF NOT EXISTS withdrawal_method TEXT;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_dsr_requests_status ON public.dsr_requests(status);
CREATE INDEX IF NOT EXISTS idx_dsr_requests_deadline ON public.dsr_requests(deadline);
CREATE INDEX IF NOT EXISTS idx_data_breaches_severity ON public.data_breaches(severity);
CREATE INDEX IF NOT EXISTS idx_data_breaches_status ON public.data_breaches(status);
CREATE INDEX IF NOT EXISTS idx_processing_activities_active ON public.processing_activities(is_active);