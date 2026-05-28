-- Drop the existing job_descriptions table
DROP TABLE IF EXISTS public.job_descriptions;

-- Create job_descriptions table with correct schema
CREATE TABLE public.job_descriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  position_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT,
  responsibilities TEXT NOT NULL,
  requirements TEXT NOT NULL,
  qualifications TEXT,
  skills TEXT,
  working_conditions TEXT,
  salary_range_min NUMERIC,
  salary_range_max NUMERIC,
  employment_type TEXT NOT NULL DEFAULT 'full_time',
  experience_years INTEGER,
  education_level TEXT,
  language_requirements TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.job_descriptions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Admins and HR can manage job descriptions"
  ON public.job_descriptions
  FOR ALL
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "Anyone can view active job descriptions"
  ON public.job_descriptions
  FOR SELECT
  USING (is_active = true);

-- Create trigger for updated_at
CREATE TRIGGER update_job_descriptions_updated_at
  BEFORE UPDATE ON public.job_descriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();