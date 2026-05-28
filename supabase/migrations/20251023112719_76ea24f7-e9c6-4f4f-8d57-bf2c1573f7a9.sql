-- Create work schedules table
CREATE TABLE public.work_schedules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  schedule_type TEXT NOT NULL DEFAULT 'fixed', -- fixed, hourly, shift
  start_time TIME,
  end_time TIME,
  working_hours_per_week NUMERIC,
  effective_from DATE NOT NULL,
  effective_to DATE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view work schedules"
ON public.work_schedules FOR SELECT
USING (true);

CREATE POLICY "Admins and HR can manage work schedules"
ON public.work_schedules FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- Create notifications table
CREATE TABLE public.notifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'general', -- general, birthday, announcement, document
  target_audience TEXT NOT NULL DEFAULT 'all', -- all, specific, role
  employee_ids UUID[],
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view notifications targeted to them"
ON public.notifications FOR SELECT
USING (
  target_audience = 'all' OR 
  auth.uid() = ANY(employee_ids) OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "Admins and HR can manage notifications"
ON public.notifications FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- Create document templates table
CREATE TABLE public.document_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  template_type TEXT NOT NULL, -- contract, certificate, report, policy
  content TEXT NOT NULL, -- Template content with placeholders
  is_active BOOLEAN NOT NULL DEFAULT true,
  requires_signature BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.document_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Anyone can view active templates"
ON public.document_templates FOR SELECT
USING (is_active = true);

CREATE POLICY "Admins and HR can manage templates"
ON public.document_templates FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- Create document signatures table
CREATE TABLE public.document_signatures (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  signed_at TIMESTAMP WITH TIME ZONE,
  signature_data TEXT, -- Base64 signature image or digital signature
  ip_address TEXT,
  is_acknowledged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.document_signatures ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own signatures"
ON public.document_signatures FOR SELECT
USING (
  employee_id IN (
    SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  ) OR
  has_role(auth.uid(), 'admin') OR 
  has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "Users can create their own signatures"
ON public.document_signatures FOR INSERT
WITH CHECK (
  employee_id IN (
    SELECT id FROM employees WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);

CREATE POLICY "Admins and HR can manage signatures"
ON public.document_signatures FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'hr_manager'));

-- Add update trigger for work_schedules
CREATE TRIGGER update_work_schedules_updated_at
BEFORE UPDATE ON public.work_schedules
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add update trigger for document_templates
CREATE TRIGGER update_document_templates_updated_at
BEFORE UPDATE ON public.document_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();