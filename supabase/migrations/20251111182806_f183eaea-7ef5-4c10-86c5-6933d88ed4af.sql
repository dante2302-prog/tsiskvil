-- Create public holidays table
CREATE TABLE IF NOT EXISTS public.public_holidays (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  holiday_date DATE NOT NULL,
  is_recurring BOOLEAN NOT NULL DEFAULT true,
  year INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(holiday_date)
);

-- Enable RLS
ALTER TABLE public.public_holidays ENABLE ROW LEVEL SECURITY;

-- Policy: Admins and HR can manage holidays
CREATE POLICY "Admins and HR can manage public holidays"
ON public.public_holidays
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Policy: Everyone can view active holidays
CREATE POLICY "Everyone can view active public holidays"
ON public.public_holidays
FOR SELECT
USING (is_active = true);

-- Add updated_at trigger
CREATE TRIGGER update_public_holidays_updated_at
BEFORE UPDATE ON public.public_holidays
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert Georgian public holidays for 2024-2025
INSERT INTO public.public_holidays (name, holiday_date, is_recurring, year) VALUES
-- 2024
('ახალი წელი', '2024-01-01', true, 2024),
('ახალი წელი (მეორე დღე)', '2024-01-02', true, 2024),
('ბადობა', '2024-01-07', true, 2024),
('დედის დღე', '2024-03-03', true, 2024),
('ქალთა საერთაშორისო დღე', '2024-03-08', true, 2024),
('ეროვნული ერთიანობის დღე', '2024-04-09', true, 2024),
('აღდგომა', '2024-05-05', false, 2024),
('ფაშიზმზე გამარჯვების დღე', '2024-05-09', true, 2024),
('წმინდა ანდრია პირველწოდებულის დღე', '2024-05-12', true, 2024),
('დამოუკიდებლობის დღე', '2024-05-26', true, 2024),
('მარიამობა', '2024-08-28', true, 2024),
('მწყემსმთავრობის დღე', '2024-10-14', true, 2024),
('გიორგობა', '2024-11-23', true, 2024),

-- 2025
('ახალი წელი', '2025-01-01', true, 2025),
('ახალი წელი (მეორე დღე)', '2025-01-02', true, 2025),
('ბადობა', '2025-01-07', true, 2025),
('დედის დღე', '2025-03-03', true, 2025),
('ქალთა საერთაშორისო დღე', '2025-03-08', true, 2025),
('ეროვნული ერთიანობის დღე', '2025-04-09', true, 2025),
('აღდგომა', '2025-04-20', false, 2025),
('ფაშიზმზე გამარჯვების დღე', '2025-05-09', true, 2025),
('წმინდა ანდრია პირველწოდებულის დღე', '2025-05-12', true, 2025),
('დამოუკიდებლობის დღე', '2025-05-26', true, 2025),
('მარიამობა', '2025-08-28', true, 2025),
('მწყემსმთავრობის დღე', '2025-10-14', true, 2025),
('გიორგობა', '2025-11-23', true, 2025)
ON CONFLICT (holiday_date) DO NOTHING;