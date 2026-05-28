-- Create job_vacancies table if not exists
CREATE TABLE IF NOT EXISTS public.job_vacancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  position_id uuid REFERENCES public.positions(id),
  department_id uuid REFERENCES public.departments(id),
  description text,
  requirements text,
  employment_type text NOT NULL DEFAULT 'full_time',
  experience_level text,
  salary_min numeric,
  salary_max numeric,
  location text,
  remote_option boolean DEFAULT false,
  openings_count integer DEFAULT 1,
  status text DEFAULT 'open',
  opened_date date DEFAULT CURRENT_DATE,
  closed_date date,
  filled_date date,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.job_vacancies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view job vacancies"
  ON public.job_vacancies FOR SELECT
  USING (true);

CREATE POLICY "Admins and HR can manage job vacancies"
  ON public.job_vacancies FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Create candidates table if not exists
CREATE TABLE IF NOT EXISTS public.candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vacancy_id uuid REFERENCES public.job_vacancies(id),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  resume_url text,
  cover_letter text,
  status text DEFAULT 'new',
  source text,
  applied_date date DEFAULT CURRENT_DATE,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR can manage candidates"
  ON public.candidates FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Create announcements table if not exists
CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  announcement_type text NOT NULL,
  priority text DEFAULT 'normal',
  is_pinned boolean DEFAULT false,
  published boolean DEFAULT false,
  target_audience text DEFAULT 'all',
  created_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published announcements"
  ON public.announcements FOR SELECT
  USING (published = true OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins and HR can manage announcements"
  ON public.announcements FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- Add avatar_url to employees table if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'employees' 
    AND column_name = 'avatar_url'
  ) THEN
    ALTER TABLE public.employees ADD COLUMN avatar_url text;
  END IF;
END $$;

-- Create vehicle_requests table
CREATE TABLE IF NOT EXISTS public.vehicle_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  manager_id uuid REFERENCES public.employees(id),
  vehicle_type text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  start_time time,
  end_time time,
  destination text NOT NULL,
  purpose text,
  passengers_count integer DEFAULT 1,
  status text NOT NULL DEFAULT 'pending',
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.vehicle_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create their own vehicle requests"
  ON public.vehicle_requests FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view their own vehicle requests"
  ON public.vehicle_requests FOR SELECT
  USING (
    user_id = auth.uid() 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR is_manager_of_employee(auth.uid(), employee_id)
  );

CREATE POLICY "Managers can update vehicle requests"
  ON public.vehicle_requests FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR is_manager_of_employee(auth.uid(), employee_id)
  );

-- Create business_trip_requests table
CREATE TABLE IF NOT EXISTS public.business_trip_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  manager_id uuid REFERENCES public.employees(id),
  destination text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  purpose text NOT NULL,
  estimated_budget numeric,
  accommodation_needed boolean DEFAULT false,
  transportation_type text,
  status text NOT NULL DEFAULT 'pending',
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE public.business_trip_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create their own business trip requests"
  ON public.business_trip_requests FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view their own business trip requests"
  ON public.business_trip_requests FOR SELECT
  USING (
    user_id = auth.uid() 
    OR has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR is_manager_of_employee(auth.uid(), employee_id)
  );

CREATE POLICY "Managers can update business trip requests"
  ON public.business_trip_requests FOR UPDATE
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'hr_manager'::app_role)
    OR is_manager_of_employee(auth.uid(), employee_id)
  );