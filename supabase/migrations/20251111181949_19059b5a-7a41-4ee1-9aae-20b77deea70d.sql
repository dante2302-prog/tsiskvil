-- Create shift templates table
CREATE TABLE IF NOT EXISTS public.shift_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  shift_name TEXT,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  break_duration INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.shift_templates ENABLE ROW LEVEL SECURITY;

-- Policy: Admins and HR can manage templates
CREATE POLICY "Admins and HR can manage shift templates"
ON public.shift_templates
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Policy: Anyone can view active templates
CREATE POLICY "Anyone can view active shift templates"
ON public.shift_templates
FOR SELECT
USING (is_active = true);

-- Add updated_at trigger
CREATE TRIGGER update_shift_templates_updated_at
BEFORE UPDATE ON public.shift_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default templates
INSERT INTO public.shift_templates (name, description, shift_name, start_time, end_time, break_duration) VALUES
('დილის ცვლა', 'სტანდარტული დილის გრაფიკი', 'დილის ცვლა', '08:00', '16:00', 60),
('დღის ცვლა', 'სტანდარტული დღის გრაფიკი', 'დღის ცვლა', '09:00', '18:00', 60),
('საღამოს ცვლა', 'საღამოს გრაფიკი', 'საღამოს ცვლა', '16:00', '00:00', 60),
('ღამის ცვლა', 'ღამის გრაფიკი', 'ღამის ცვლა', '22:00', '06:00', 60),
('12-საათიანი დღის', '12-საათიანი დღის ცვლა', '12-საათიანი დღის', '08:00', '20:00', 60),
('12-საათიანი ღამის', '12-საათიანი ღამის ცვლა', '12-საათიანი ღამის', '20:00', '08:00', 60)
ON CONFLICT DO NOTHING;