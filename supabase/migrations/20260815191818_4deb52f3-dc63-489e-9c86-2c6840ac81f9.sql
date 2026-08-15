-- ============ TRAVEL VENDORS ============
CREATE TABLE public.travel_vendors (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  vendor_type TEXT NOT NULL DEFAULT 'hotel',
  source TEXT NOT NULL DEFAULT 'internal',
  city TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Georgia',
  address TEXT,
  contact_person TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  website TEXT,
  corporate_rate NUMERIC,
  currency TEXT NOT NULL DEFAULT 'GEL',
  room_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating NUMERIC,
  contract_start_date DATE,
  contract_end_date DATE,
  contract_file_url TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_vendors TO authenticated;
GRANT ALL ON public.travel_vendors TO service_role;
ALTER TABLE public.travel_vendors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view vendors"
ON public.travel_vendors FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and HR manage vendors"
ON public.travel_vendors FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))
WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

CREATE TRIGGER update_travel_vendors_updated_at
BEFORE UPDATE ON public.travel_vendors
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_travel_vendors_city ON public.travel_vendors(city);
CREATE INDEX idx_travel_vendors_type ON public.travel_vendors(vendor_type);

-- ============ PER DIEM RATES ============
CREATE TABLE public.per_diem_rates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  country TEXT NOT NULL DEFAULT 'Georgia',
  city TEXT,
  daily_rate NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'GEL',
  is_active BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.per_diem_rates TO authenticated;
GRANT ALL ON public.per_diem_rates TO service_role;
ALTER TABLE public.per_diem_rates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view per diem rates"
ON public.per_diem_rates FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and HR manage per diem rates"
ON public.per_diem_rates FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))
WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

CREATE TRIGGER update_per_diem_rates_updated_at
BEFORE UPDATE ON public.per_diem_rates
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ TRAVEL POLICY LIMITS ============
CREATE TABLE public.travel_policy_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  city TEXT,
  country TEXT NOT NULL DEFAULT 'Georgia',
  role_level TEXT,
  max_nightly_rate NUMERIC NOT NULL,
  currency TEXT NOT NULL DEFAULT 'GEL',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_policy_limits TO authenticated;
GRANT ALL ON public.travel_policy_limits TO service_role;
ALTER TABLE public.travel_policy_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view travel limits"
ON public.travel_policy_limits FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins and HR manage travel limits"
ON public.travel_policy_limits FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))
WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

CREATE TRIGGER update_travel_policy_limits_updated_at
BEFORE UPDATE ON public.travel_policy_limits
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ TRAVEL BOOKINGS ============
CREATE TABLE public.travel_bookings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trip_id UUID REFERENCES public.business_trip_requests(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES public.employees(id) ON DELETE SET NULL,
  branch_id UUID,
  vendor_id UUID REFERENCES public.travel_vendors(id) ON DELETE SET NULL,
  booking_type TEXT NOT NULL DEFAULT 'hotel',
  vendor_name_manual TEXT,
  city TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Georgia',
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  nights INTEGER NOT NULL DEFAULT 1,
  room_type TEXT,
  guests INTEGER NOT NULL DEFAULT 1,
  nightly_rate NUMERIC NOT NULL DEFAULT 0,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  per_diem_days INTEGER NOT NULL DEFAULT 0,
  per_diem_rate NUMERIC NOT NULL DEFAULT 0,
  per_diem_total NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'GEL',
  status TEXT NOT NULL DEFAULT 'requested',
  confirmation_number TEXT,
  voucher_url TEXT,
  exceeds_limit BOOLEAN NOT NULL DEFAULT false,
  limit_amount NUMERIC,
  limit_approved_by UUID,
  limit_approved_at TIMESTAMPTZ,
  expense_request_id UUID REFERENCES public.expense_requests(id) ON DELETE SET NULL,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.travel_bookings TO authenticated;
GRANT ALL ON public.travel_bookings TO service_role;
ALTER TABLE public.travel_bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR manage bookings"
ON public.travel_bookings FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'))
WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

CREATE POLICY "Employees view own bookings"
ON public.travel_bookings FOR SELECT TO authenticated
USING (employee_id = public.get_current_employee_id());

CREATE POLICY "Managers view team bookings"
ON public.travel_bookings FOR SELECT TO authenticated
USING (employee_id IS NOT NULL AND public.is_manager_of_employee(auth.uid(), employee_id));

CREATE POLICY "Employees create own bookings"
ON public.travel_bookings FOR INSERT TO authenticated
WITH CHECK (employee_id = public.get_current_employee_id());

CREATE TRIGGER update_travel_bookings_updated_at
BEFORE UPDATE ON public.travel_bookings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_travel_bookings_trip ON public.travel_bookings(trip_id);
CREATE INDEX idx_travel_bookings_employee ON public.travel_bookings(employee_id);
CREATE INDEX idx_travel_bookings_status ON public.travel_bookings(status);

-- ============ BOOKING CALCULATION + LIMIT CHECK ============
CREATE OR REPLACE FUNCTION public.travel_booking_prepare()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit NUMERIC;
  v_rate NUMERIC;
BEGIN
  IF NEW.check_out_date > NEW.check_in_date THEN
    NEW.nights := (NEW.check_out_date - NEW.check_in_date);
  ELSE
    NEW.nights := 1;
  END IF;

  NEW.total_amount := COALESCE(NEW.nightly_rate,0) * NEW.nights;

  IF NEW.per_diem_days IS NULL OR NEW.per_diem_days = 0 THEN
    NEW.per_diem_days := NEW.nights + 1;
  END IF;

  IF COALESCE(NEW.per_diem_rate,0) = 0 THEN
    SELECT daily_rate INTO v_rate
    FROM public.per_diem_rates
    WHERE is_active = true
      AND (city = NEW.city OR (city IS NULL AND country = NEW.country))
    ORDER BY (city = NEW.city) DESC NULLS LAST
    LIMIT 1;
    NEW.per_diem_rate := COALESCE(v_rate, 0);
  END IF;

  NEW.per_diem_total := COALESCE(NEW.per_diem_rate,0) * COALESCE(NEW.per_diem_days,0);

  SELECT max_nightly_rate INTO v_limit
  FROM public.travel_policy_limits
  WHERE is_active = true
    AND (city = NEW.city OR (city IS NULL AND country = NEW.country))
  ORDER BY (city = NEW.city) DESC NULLS LAST
  LIMIT 1;

  NEW.limit_amount := v_limit;
  NEW.exceeds_limit := (v_limit IS NOT NULL AND COALESCE(NEW.nightly_rate,0) > v_limit);

  RETURN NEW;
END;
$$;

CREATE TRIGGER travel_booking_prepare_trg
BEFORE INSERT OR UPDATE ON public.travel_bookings
FOR EACH ROW EXECUTE FUNCTION public.travel_booking_prepare();

-- ============ AUTO EXPENSE ON COMPLETION ============
CREATE OR REPLACE FUNCTION public.travel_booking_create_expense()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_expense_id UUID;
  v_total NUMERIC;
BEGIN
  IF NEW.status = 'completed' AND COALESCE(OLD.status,'') <> 'completed' AND NEW.expense_request_id IS NULL THEN
    v_total := COALESCE(NEW.total_amount,0) + COALESCE(NEW.per_diem_total,0);

    INSERT INTO public.expense_requests (
      employee_id, branch_id, amount, currency, description,
      business_purpose, expense_date, status, submitted_at
    ) VALUES (
      NEW.employee_id,
      COALESCE(NEW.branch_id, public.get_default_branch_id()),
      v_total,
      NEW.currency,
      'მივლინების ხარჯი: ' || NEW.city || ' (' || NEW.check_in_date || ' - ' || NEW.check_out_date || ')',
      'სასტუმრო ' || COALESCE(NEW.total_amount,0)::text || ' + სადღეღამისო ' || COALESCE(NEW.per_diem_total,0)::text,
      NEW.check_out_date,
      'pending',
      now()
    ) RETURNING id INTO v_expense_id;

    NEW.expense_request_id := v_expense_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER travel_booking_expense_trg
BEFORE UPDATE ON public.travel_bookings
FOR EACH ROW EXECUTE FUNCTION public.travel_booking_create_expense();

-- ============ BENCHMARK OPT IN ============
CREATE TABLE public.benchmark_opt_in (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  region TEXT NOT NULL DEFAULT 'Tbilisi',
  company_size_band TEXT NOT NULL DEFAULT '50-199',
  industry TEXT,
  enabled_by UUID,
  enabled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.benchmark_opt_in TO authenticated;
GRANT ALL ON public.benchmark_opt_in TO service_role;
ALTER TABLE public.benchmark_opt_in ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR view opt in"
ON public.benchmark_opt_in FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

CREATE POLICY "Admins manage opt in"
ON public.benchmark_opt_in FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin'))
WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER update_benchmark_opt_in_updated_at
BEFORE UPDATE ON public.benchmark_opt_in
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ SALARY BENCHMARKS (aggregated only) ============
CREATE TABLE public.salary_benchmarks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  position_category TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'Tbilisi',
  company_size_band TEXT NOT NULL DEFAULT '50-199',
  p25 NUMERIC NOT NULL,
  p50 NUMERIC NOT NULL,
  p75 NUMERIC NOT NULL,
  sample_size INTEGER NOT NULL,
  company_count INTEGER NOT NULL DEFAULT 1,
  currency TEXT NOT NULL DEFAULT 'GEL',
  source TEXT NOT NULL DEFAULT 'internal',
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (position_category, region, company_size_band, source)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.salary_benchmarks TO authenticated;
GRANT ALL ON public.salary_benchmarks TO service_role;
ALTER TABLE public.salary_benchmarks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and HR view benchmarks"
ON public.salary_benchmarks FOR SELECT TO authenticated
USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager'));

CREATE POLICY "Admins manage benchmarks"
ON public.salary_benchmarks FOR ALL TO authenticated
USING (public.has_role(auth.uid(),'admin'))
WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER update_salary_benchmarks_updated_at
BEFORE UPDATE ON public.salary_benchmarks
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ REFRESH FUNCTION (k-anonymity >= 5) ============
CREATE OR REPLACE FUNCTION public.refresh_salary_benchmarks()
RETURNS TABLE(categories_updated INTEGER, categories_skipped INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_region TEXT;
  v_band TEXT;
  v_updated INTEGER := 0;
  v_skipped INTEGER := 0;
  r RECORD;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')) THEN
    RAISE EXCEPTION 'insufficient privileges';
  END IF;

  SELECT region, company_size_band INTO v_region, v_band
  FROM public.benchmark_opt_in ORDER BY created_at LIMIT 1;

  v_region := COALESCE(v_region, 'Tbilisi');
  v_band := COALESCE(v_band, '50-199');

  FOR r IN
    SELECT
      COALESCE(NULLIF(TRIM(e.position), ''), 'სხვა') AS category,
      COUNT(*)::int AS n,
      percentile_cont(0.25) WITHIN GROUP (ORDER BY p.base_salary) AS q25,
      percentile_cont(0.50) WITHIN GROUP (ORDER BY p.base_salary) AS q50,
      percentile_cont(0.75) WITHIN GROUP (ORDER BY p.base_salary) AS q75
    FROM public.employees e
    JOIN LATERAL (
      SELECT pr.base_salary
      FROM public.payroll pr
      WHERE pr.employee_id = e.id AND pr.base_salary > 0
      ORDER BY pr.year DESC, pr.month DESC
      LIMIT 1
    ) p ON true
    WHERE e.status = 'active'
    GROUP BY 1
  LOOP
    IF r.n < 5 THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    INSERT INTO public.salary_benchmarks
      (position_category, region, company_size_band, p25, p50, p75, sample_size, source, calculated_at)
    VALUES
      (r.category, v_region, v_band, ROUND(r.q25,2), ROUND(r.q50,2), ROUND(r.q75,2), r.n, 'internal', now())
    ON CONFLICT (position_category, region, company_size_band, source)
    DO UPDATE SET p25 = EXCLUDED.p25, p50 = EXCLUDED.p50, p75 = EXCLUDED.p75,
                  sample_size = EXCLUDED.sample_size, calculated_at = now(), updated_at = now();

    v_updated := v_updated + 1;
  END LOOP;

  RETURN QUERY SELECT v_updated, v_skipped;
END;
$$;

-- ============ SEED DEFAULTS ============
INSERT INTO public.per_diem_rates (country, city, daily_rate, currency, notes) VALUES
  ('Georgia', NULL, 40, 'GEL', 'ბაზისური ტარიფი საქართველოს ტერიტორიაზე'),
  ('Georgia', 'Tbilisi', 50, 'GEL', 'დედაქალაქი'),
  ('Georgia', 'Batumi', 50, 'GEL', 'საკურორტო ზონა');

INSERT INTO public.travel_policy_limits (country, city, max_nightly_rate, currency) VALUES
  ('Georgia', NULL, 200, 'GEL'),
  ('Georgia', 'Tbilisi', 250, 'GEL'),
  ('Georgia', 'Batumi', 250, 'GEL');

INSERT INTO public.benchmark_opt_in (is_enabled, region, company_size_band) VALUES (false, 'Tbilisi', '50-199');