
-- Add esim_needed to business_trip_requests
ALTER TABLE public.business_trip_requests ADD COLUMN IF NOT EXISTS esim_needed boolean DEFAULT false;

-- eSIM Plans table (Global Cell only)
CREATE TABLE public.esim_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region text NOT NULL,
  country text,
  data_gb numeric NOT NULL,
  validity_days integer NOT NULL,
  price numeric NOT NULL,
  currency text NOT NULL DEFAULT 'GEL',
  description text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.esim_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view esim_plans" ON public.esim_plans
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin/HR can manage esim_plans" ON public.esim_plans
  FOR ALL TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)
  )
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- eSIM Requests table
CREATE TABLE public.esim_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES public.business_trip_requests(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES public.esim_plans(id),
  employee_id uuid NOT NULL REFERENCES public.employees(id),
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  approved_by uuid,
  approved_at timestamptz,
  rejection_reason text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE public.esim_requests ENABLE ROW LEVEL SECURITY;

-- Employee sees own requests
CREATE POLICY "Employees can view own esim_requests" ON public.esim_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Employee can insert own requests
CREATE POLICY "Employees can create esim_requests" ON public.esim_requests
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Admin/HR can view all
CREATE POLICY "Admin/HR can view all esim_requests" ON public.esim_requests
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Admin/HR can update
CREATE POLICY "Admin/HR can update esim_requests" ON public.esim_requests
  FOR UPDATE TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)
  )
  WITH CHECK (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

-- Prefill Global Cell plans
INSERT INTO public.esim_plans (region, country, data_gb, validity_days, price, currency, description) VALUES
  ('ევროპა', NULL, 1, 7, 15, 'GEL', 'ევროპა 1GB - 7 დღე'),
  ('ევროპა', NULL, 3, 15, 30, 'GEL', 'ევროპა 3GB - 15 დღე'),
  ('ევროპა', NULL, 5, 30, 45, 'GEL', 'ევროპა 5GB - 30 დღე'),
  ('ევროპა', NULL, 10, 30, 75, 'GEL', 'ევროპა 10GB - 30 დღე'),
  ('თურქეთი', 'თურქეთი', 1, 7, 12, 'GEL', 'თურქეთი 1GB - 7 დღე'),
  ('თურქეთი', 'თურქეთი', 3, 15, 25, 'GEL', 'თურქეთი 3GB - 15 დღე'),
  ('თურქეთი', 'თურქეთი', 5, 30, 40, 'GEL', 'თურქეთი 5GB - 30 დღე'),
  ('აზია', NULL, 1, 7, 18, 'GEL', 'აზია 1GB - 7 დღე'),
  ('აზია', NULL, 3, 15, 35, 'GEL', 'აზია 3GB - 15 დღე'),
  ('აზია', NULL, 5, 30, 55, 'GEL', 'აზია 5GB - 30 დღე'),
  ('ამერიკა', NULL, 1, 7, 20, 'GEL', 'ამერიკა 1GB - 7 დღე'),
  ('ამერიკა', NULL, 3, 15, 40, 'GEL', 'ამერიკა 3GB - 15 დღე'),
  ('ამერიკა', NULL, 5, 30, 60, 'GEL', 'ამერიკა 5GB - 30 დღე'),
  ('გლობალური', NULL, 1, 7, 25, 'GEL', 'გლობალური 1GB - 7 დღე'),
  ('გლობალური', NULL, 3, 15, 50, 'GEL', 'გლობალური 3GB - 15 დღე'),
  ('გლობალური', NULL, 5, 30, 80, 'GEL', 'გლობალური 5GB - 30 დღე');

-- Notification trigger for eSIM requests
CREATE OR REPLACE FUNCTION public.notify_esim_request()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $$
DECLARE
  employee_name TEXT;
  trip_dest TEXT;
BEGIN
  SELECT full_name INTO employee_name FROM employees WHERE id = NEW.employee_id;
  SELECT destination INTO trip_dest FROM business_trip_requests WHERE id = NEW.trip_id;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO notifications (title, message, type, target_audience, created_by, user_id)
    SELECT
      'ახალი eSIM მოთხოვნა',
      employee_name || '-მა მოითხოვა eSIM პაკეტი მივლინებისთვის: ' || trip_dest,
      'general', 'specific', NEW.user_id, ur.user_id
    FROM user_roles ur WHERE ur.role IN ('admin', 'hr_manager');
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('approved', 'rejected') THEN
    INSERT INTO notifications (title, message, type, target_audience, user_id, created_by)
    VALUES (
      CASE WHEN NEW.status = 'approved' THEN 'eSIM მოთხოვნა დამტკიცდა' ELSE 'eSIM მოთხოვნა უარყოფილია' END,
      'თქვენი eSIM მოთხოვნა (' || trip_dest || ') ' ||
        CASE WHEN NEW.status = 'approved' THEN 'დამტკიცდა. გთხოვთ დაელოდოთ აქტივაციის ინსტრუქციას.' 
        ELSE 'უარყოფილია' || COALESCE('. მიზეზი: ' || NEW.rejection_reason, '') END,
      'general', 'specific', NEW.user_id, NEW.approved_by
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_esim_request_change
  AFTER INSERT OR UPDATE ON public.esim_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_esim_request();
