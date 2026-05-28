-- Create table for storing translatable UI texts
CREATE TABLE public.ui_texts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  ka_text TEXT NOT NULL,
  en_text TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.ui_texts ENABLE ROW LEVEL SECURITY;

-- Create policies for ui_texts
CREATE POLICY "Anyone can view ui texts"
ON public.ui_texts
FOR SELECT
USING (true);

CREATE POLICY "Admins can manage ui texts"
ON public.ui_texts
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_ui_texts_updated_at
BEFORE UPDATE ON public.ui_texts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some default texts
INSERT INTO public.ui_texts (key, ka_text, en_text, category, description) VALUES
('app.title', 'HR მართვის სისტემა', 'HR Management System', 'general', 'Main application title'),
('employees.title', 'თანამშრომლები', 'Employees', 'employees', 'Employees page title'),
('payroll.title', 'ხელფასები', 'Payroll', 'payroll', 'Payroll page title'),
('attendance.title', 'დასწრება', 'Attendance', 'attendance', 'Attendance page title'),
('dashboard.title', 'მთავარი', 'Dashboard', 'dashboard', 'Dashboard page title');