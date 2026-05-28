-- Create job_descriptions table
CREATE TABLE public.job_descriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  title_en TEXT,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  position TEXT NOT NULL,
  position_en TEXT,
  description TEXT NOT NULL,
  description_en TEXT,
  responsibilities TEXT NOT NULL,
  responsibilities_en TEXT,
  requirements TEXT NOT NULL,
  requirements_en TEXT,
  qualifications TEXT,
  qualifications_en TEXT,
  employment_type TEXT NOT NULL DEFAULT 'full-time',
  experience_level TEXT,
  salary_range_min NUMERIC,
  salary_range_max NUMERIC,
  benefits TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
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