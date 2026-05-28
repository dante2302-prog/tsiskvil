-- Create objectives table
CREATE TABLE IF NOT EXISTS public.objectives (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  objective_type TEXT NOT NULL DEFAULT 'company',
  time_period TEXT NOT NULL DEFAULT 'quarterly',
  fiscal_year INTEGER NOT NULL,
  fiscal_quarter INTEGER,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'on_track',
  progress NUMERIC NOT NULL DEFAULT 0,
  owner_id UUID,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create key_results table
CREATE TABLE IF NOT EXISTS public.key_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  objective_id UUID NOT NULL REFERENCES public.objectives(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  metric_type TEXT NOT NULL DEFAULT 'percentage',
  target_value NUMERIC NOT NULL,
  current_value NUMERIC NOT NULL DEFAULT 0,
  unit TEXT,
  status TEXT NOT NULL DEFAULT 'on_track',
  owner_id UUID,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.objectives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_results ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for objectives
CREATE POLICY "Anyone can view objectives"
  ON public.objectives
  FOR SELECT
  USING (true);

CREATE POLICY "Admins and HR can manage objectives"
  ON public.objectives
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Create RLS policies for key_results
CREATE POLICY "Anyone can view key results"
  ON public.key_results
  FOR SELECT
  USING (true);

CREATE POLICY "Admins and HR can manage key results"
  ON public.key_results
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Create triggers for updated_at
CREATE TRIGGER update_objectives_updated_at
  BEFORE UPDATE ON public.objectives
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_key_results_updated_at
  BEFORE UPDATE ON public.key_results
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert test data for objectives
INSERT INTO public.objectives (title, description, objective_type, time_period, fiscal_year, fiscal_quarter, start_date, end_date, status, progress)
VALUES
  ('გაყიდვების ზრდა 30%-ით', 'კომპანიის გაყიდვების მოცულობის 30%-ით გაზრდა 2025 წლის პირველ კვარტალში', 'company', 'quarterly', 2025, 1, '2025-01-01', '2025-03-31', 'on_track', 65),
  ('მომხმარებელთა კმაყოფილების გაზრდა', 'მომხმარებელთა კმაყოფილების ინდექსის 90%-მდე ამაღლება', 'company', 'quarterly', 2025, 1, '2025-01-01', '2025-03-31', 'on_track', 72),
  ('ახალი პროდუქტის გაშვება', 'ახალი პროდუქტის წარმატებით გაშვება და 1000+ აქტიური მომხმარებლის მოზიდვა', 'department', 'quarterly', 2025, 1, '2025-01-01', '2025-03-31', 'at_risk', 45),
  ('თანამშრომლების ჩართულობის ზრდა', 'თანამშრომლების ჩართულობის ინდექსის 85%-მდე გაზრდა', 'company', 'annual', 2025, NULL, '2025-01-01', '2025-12-31', 'on_track', 55);

-- Get IDs of inserted objectives
DO $$
DECLARE
  obj1_id UUID;
  obj2_id UUID;
  obj3_id UUID;
  obj4_id UUID;
BEGIN
  SELECT id INTO obj1_id FROM public.objectives WHERE title = 'გაყიდვების ზრდა 30%-ით' LIMIT 1;
  SELECT id INTO obj2_id FROM public.objectives WHERE title = 'მომხმარებელთა კმაყოფილების გაზრდა' LIMIT 1;
  SELECT id INTO obj3_id FROM public.objectives WHERE title = 'ახალი პროდუქტის გაშვება' LIMIT 1;
  SELECT id INTO obj4_id FROM public.objectives WHERE title = 'თანამშრომლების ჩართულობის ზრდა' LIMIT 1;

  -- Insert key results for objective 1
  INSERT INTO public.key_results (objective_id, title, metric_type, target_value, current_value, unit, status)
  VALUES
    (obj1_id, 'ყოველთვიური შემოსავალი', 'currency', 150000, 97500, '₾', 'on_track'),
    (obj1_id, 'ახალი კლიენტების რაოდენობა', 'number', 50, 35, 'კლიენტი', 'on_track'),
    (obj1_id, 'კონვერსიის კოეფიციენტი', 'percentage', 15, 9, '%', 'behind');

  -- Insert key results for objective 2
  INSERT INTO public.key_results (objective_id, title, metric_type, target_value, current_value, unit, status)
  VALUES
    (obj2_id, 'NPS ქულა', 'score', 90, 75, 'ქულა', 'on_track'),
    (obj2_id, 'რეკლამაციების შემცირება', 'percentage', 80, 65, '%', 'on_track'),
    (obj2_id, 'საშუალო პასუხის დრო', 'time', 2, 2.5, 'საათი', 'at_risk');

  -- Insert key results for objective 3
  INSERT INTO public.key_results (objective_id, title, metric_type, target_value, current_value, unit, status)
  VALUES
    (obj3_id, 'აქტიური მომხმარებლები', 'number', 1000, 450, 'მომხმარებელი', 'at_risk'),
    (obj3_id, 'პროდუქტის ჩამოტვირთვები', 'number', 5000, 2800, 'ჩამოტვირთვა', 'on_track'),
    (obj3_id, 'მომხმარებელთა შენარჩუნება', 'percentage', 70, 35, '%', 'behind');

  -- Insert key results for objective 4
  INSERT INTO public.key_results (objective_id, title, metric_type, target_value, current_value, unit, status)
  VALUES
    (obj4_id, 'თანამშრომლების ჩართულობის ინდექსი', 'percentage', 85, 47, '%', 'on_track'),
    (obj4_id, 'შიდა კომუნიკაციის კმაყოფილება', 'score', 8, 5, 'ქულა', 'on_track'),
    (obj4_id, 'სასწავლო პროგრამების დასრულება', 'percentage', 90, 60, '%', 'on_track');
END $$;