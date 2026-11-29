ALTER TABLE public.contracts
  ADD COLUMN employer_signer_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN employer_signed_at timestamptz,
  ADD COLUMN employer_signed_by_name text,
  ADD COLUMN employer_signature_data text;

UPDATE public.contracts
SET signature_status = 'awaiting_employee'
WHERE signature_status = 'pending';

DROP FUNCTION IF EXISTS public.send_contract_for_signature(uuid);

CREATE FUNCTION public.send_contract_for_signature(_contract_id uuid, _employer_employee_id uuid DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.contracts%ROWTYPE;
  signer public.employees%ROWTYPE;
  employee_name text;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  IF _employer_employee_id IS NULL THEN
    RAISE EXCEPTION 'employer signer required';
  END IF;

  SELECT * INTO c FROM public.contracts
  WHERE id = _contract_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF c.signature_status <> 'none' THEN RAISE EXCEPTION 'signature already started'; END IF;
  IF c.employee_id = _employer_employee_id THEN RAISE EXCEPTION 'employee cannot sign for employer'; END IF;

  SELECT * INTO signer FROM public.employees
  WHERE id = _employer_employee_id
    AND user_id IS NOT NULL
    AND status = 'active'
    AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid employer signer'; END IF;

  UPDATE public.contracts
  SET signature_status = 'awaiting_employer',
      employer_signer_employee_id = _employer_employee_id,
      sent_for_signature_at = now(),
      updated_at = now()
  WHERE id = _contract_id;

  SELECT full_name INTO employee_name FROM public.employees WHERE id = c.employee_id;
  INSERT INTO public.notifications(title, message, type, target_audience, user_id, created_by, link)
  VALUES (
    'ხელშეკრულება დამსაქმებლის ხელმოსაწერად',
    'გთხოვთ, გაეცნოთ და მოაწეროთ ხელი ' || employee_name || '-ის ხელშეკრულებას' || coalesce(' № ' || c.contract_number, '') || '.',
    'contract', 'specific', signer.user_id, auth.uid(), '/portal'
  );
END;
$$;

CREATE FUNCTION public.sign_employer_contract(_contract_id uuid, _full_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.contracts%ROWTYPE;
  signer_user uuid;
  employee_user uuid;
  nm text := btrim(coalesce(_full_name, ''));
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authorized'; END IF;
  IF length(nm) < 3 OR length(nm) > 120 THEN RAISE EXCEPTION 'invalid name'; END IF;

  SELECT * INTO c FROM public.contracts
  WHERE id = _contract_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF c.signature_status <> 'awaiting_employer' THEN RAISE EXCEPTION 'not awaiting employer'; END IF;

  SELECT user_id INTO signer_user FROM public.employees
  WHERE id = c.employer_signer_employee_id
    AND status = 'active'
    AND deleted_at IS NULL;
  IF signer_user IS NULL OR signer_user IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  UPDATE public.contracts
  SET signature_status = 'awaiting_employee',
      employer_signed_at = now(),
      employer_signed_by_name = nm,
      employer_signature_data = 'internal-portal-employer:' || nm || ':' || now()::text,
      updated_at = now()
  WHERE id = _contract_id;

  SELECT user_id INTO employee_user FROM public.employees WHERE id = c.employee_id;
  IF employee_user IS NOT NULL THEN
    INSERT INTO public.notifications(title, message, type, target_audience, user_id, created_by, link)
    VALUES (
      'ხელშეკრულება თქვენი ხელმოსაწერადაა',
      'დამსაქმებელმა ხელი მოაწერა. გთხოვთ, გაეცნოთ და დაადასტუროთ ხელშეკრულება პორტალში.',
      'contract', 'specific', employee_user, auth.uid(), '/portal'
    );
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.sign_my_contract(_contract_id uuid, _full_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c public.contracts%ROWTYPE;
  me uuid := public.get_current_employee_id();
  nm text := btrim(coalesce(_full_name, ''));
  r record;
  employer_user uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not authorized'; END IF;
  IF length(nm) < 3 OR length(nm) > 120 THEN RAISE EXCEPTION 'invalid name'; END IF;

  SELECT * INTO c FROM public.contracts
  WHERE id = _contract_id AND employee_id = me AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF c.signature_status <> 'awaiting_employee' THEN RAISE EXCEPTION 'not awaiting employee'; END IF;

  UPDATE public.contracts
  SET signature_status = 'signed',
      signed_at = now(),
      signed_by_name = nm,
      signature_data = 'internal-portal:' || nm || ':' || now()::text,
      updated_at = now()
  WHERE id = _contract_id;

  FOR r IN SELECT DISTINCT user_id FROM public.user_roles WHERE role IN ('admin', 'hr_manager') LOOP
    INSERT INTO public.notifications(title, message, type, target_audience, user_id, link)
    VALUES (
      'ხელშეკრულება ორმხრივად ხელმოწერილია',
      nm || '-მა ხელი მოაწერა ხელშეკრულებას' || coalesce(' № ' || c.contract_number, '') || '.',
      'contract', 'specific', r.user_id, '/employees/' || c.employee_id || '?tab=contracts'
    );
  END LOOP;

  SELECT user_id INTO employer_user FROM public.employees WHERE id = c.employer_signer_employee_id;
  IF employer_user IS NOT NULL THEN
    INSERT INTO public.notifications(title, message, type, target_audience, user_id, link)
    VALUES (
      'ხელშეკრულება ორმხრივად ხელმოწერილია',
      nm || '-მა ხელი მოაწერა ხელშეკრულებას' || coalesce(' № ' || c.contract_number, '') || '.',
      'contract', 'specific', employer_user, '/portal'
    );
  END IF;
END;
$$;

CREATE FUNCTION public.guard_contract_signature_workflow()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  employee_user uuid;
  signer_user uuid;
BEGIN
  IF OLD.signature_status <> 'none'
     AND NEW.employer_signer_employee_id IS DISTINCT FROM OLD.employer_signer_employee_id THEN
    RAISE EXCEPTION 'employer signer is immutable';
  END IF;

  IF (OLD.signed_at IS NOT NULL OR OLD.signed_by_name IS NOT NULL OR OLD.signature_data IS NOT NULL)
     AND (OLD.signed_at, OLD.signed_by_name, OLD.signature_data)
         IS DISTINCT FROM (NEW.signed_at, NEW.signed_by_name, NEW.signature_data) THEN
    RAISE EXCEPTION 'employee signature is immutable';
  END IF;

  IF (OLD.employer_signed_at IS NOT NULL OR OLD.employer_signed_by_name IS NOT NULL OR OLD.employer_signature_data IS NOT NULL)
     AND (OLD.employer_signed_at, OLD.employer_signed_by_name, OLD.employer_signature_data)
         IS DISTINCT FROM (NEW.employer_signed_at, NEW.employer_signed_by_name, NEW.employer_signature_data) THEN
    RAISE EXCEPTION 'employer signature is immutable';
  END IF;

  IF NEW.signature_status IS DISTINCT FROM OLD.signature_status THEN
    IF NOT (
      (OLD.signature_status = 'none' AND NEW.signature_status = 'awaiting_employer'
        AND NEW.employer_signer_employee_id IS NOT NULL
        AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')))
      OR
      (OLD.signature_status = 'awaiting_employer' AND NEW.signature_status = 'awaiting_employee'
        AND NEW.employer_signed_at IS NOT NULL AND NEW.employer_signed_by_name IS NOT NULL)
      OR
      (OLD.signature_status = 'awaiting_employee' AND NEW.signature_status = 'signed'
        AND NEW.signed_at IS NOT NULL AND NEW.signed_by_name IS NOT NULL)
    ) THEN
      RAISE EXCEPTION 'invalid signature transition';
    END IF;
  END IF;

  IF (OLD.employer_signed_at, OLD.employer_signed_by_name, OLD.employer_signature_data)
     IS DISTINCT FROM (NEW.employer_signed_at, NEW.employer_signed_by_name, NEW.employer_signature_data) THEN
    SELECT user_id INTO signer_user FROM public.employees WHERE id = NEW.employer_signer_employee_id;
    IF OLD.signature_status <> 'awaiting_employer'
       OR NEW.signature_status <> 'awaiting_employee'
       OR auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM signer_user THEN
      RAISE EXCEPTION 'employer signature not authorized';
    END IF;
  END IF;

  IF (OLD.signed_at, OLD.signed_by_name, OLD.signature_data)
     IS DISTINCT FROM (NEW.signed_at, NEW.signed_by_name, NEW.signature_data) THEN
    SELECT user_id INTO employee_user FROM public.employees WHERE id = NEW.employee_id;
    IF OLD.signature_status <> 'awaiting_employee'
       OR NEW.signature_status <> 'signed'
       OR auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM employee_user THEN
      RAISE EXCEPTION 'employee signature not authorized';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER contracts_guard_signature_workflow
BEFORE UPDATE ON public.contracts
FOR EACH ROW EXECUTE FUNCTION public.guard_contract_signature_workflow();

DROP POLICY IF EXISTS contracts_own_view ON public.contracts;
CREATE POLICY contracts_own_view ON public.contracts
FOR SELECT TO authenticated
USING (
  employee_id = (SELECT public.get_current_employee_id())
  OR employer_signer_employee_id = (SELECT public.get_current_employee_id())
  OR (SELECT public.has_role(auth.uid(), 'admin'))
  OR (SELECT public.has_role(auth.uid(), 'hr_manager'))
);

CREATE FUNCTION public.start_employee_offboarding(
  _employee_id uuid,
  _last_day date,
  _reason text,
  _notes text DEFAULT NULL,
  _language text DEFAULT 'ka'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  emp public.employees%ROWTYPE;
  process_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  IF _last_day IS NULL THEN RAISE EXCEPTION 'last day required'; END IF;
  IF _reason NOT IN ('resignation', 'termination', 'retirement', 'end_of_contract') THEN
    RAISE EXCEPTION 'invalid reason';
  END IF;

  SELECT * INTO emp FROM public.employees
  WHERE id = _employee_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF emp.status <> 'active' THEN RAISE EXCEPTION 'employee already archived'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.offboarding_processes
    WHERE employee_id = _employee_id AND status = 'in_progress'
  ) THEN
    RAISE EXCEPTION 'offboarding already exists';
  END IF;

  INSERT INTO public.offboarding_processes(employee_id, user_id, last_day, reason, notes, created_by, status)
  VALUES (_employee_id, emp.user_id, _last_day, _reason, nullif(btrim(_notes), ''), auth.uid(), 'in_progress')
  RETURNING id INTO process_id;

  WITH task_list(title_ka, title_en, category, order_index) AS (
    VALUES
      ('ლეპტოპის დაბრუნება', 'Return laptop', 'equipment', 0),
      ('ID ბარათისა და გასაღების ჩაბარება', 'Return ID card & keys', 'equipment', 1),
      ('ელფოსტის წვდომის შეჩერება', 'Revoke email access', 'access', 2),
      ('VPN და სისტემური წვდომების მოხსნა', 'Remove VPN & system access', 'access', 3),
      ('მიმდინარე პროექტების გადაცემა', 'Hand over current projects', 'knowledge', 4),
      ('დოკუმენტაციის განახლება', 'Update documentation', 'knowledge', 5),
      ('გასვლის ინტერვიუს ჩატარება', 'Conduct exit interview', 'exit_interview', 6),
      ('გამოუყენებელი შვებულების ანაზღაურება', 'Pay unused vacation', 'final_payment', 7),
      ('ბოლო ხელფასი + ანგარიშსწორება', 'Final salary + settlement', 'final_payment', 8),
      ('შრომის წიგნაკი / ცნობების მომზადება', 'Prepare reference letters', 'documents', 9)
  )
  INSERT INTO public.offboarding_tasks(process_id, title, category, order_index, status)
  SELECT process_id,
         CASE WHEN _language = 'en' THEN title_en ELSE title_ka END,
         category,
         order_index,
         'pending'
  FROM task_list;

  UPDATE public.employees
  SET status = 'inactive', termination_date = _last_day, termination_reason = _reason, updated_at = now()
  WHERE id = _employee_id;

  INSERT INTO public.employee_history(employee_id, change_type, effective_date, reason, notes, status, applied_at)
  VALUES (_employee_id, 'termination', _last_day, _reason, nullif(btrim(_notes), ''), 'applied', now());

  RETURN process_id;
END;
$$;

CREATE FUNCTION public.reactivate_employee(_employee_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.employees WHERE id = _employee_id AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'not found';
  END IF;

  UPDATE public.employees
  SET status = 'active', termination_date = NULL, termination_reason = NULL, updated_at = now()
  WHERE id = _employee_id;

  INSERT INTO public.employee_history(employee_id, change_type, effective_date, reason, status, applied_at)
  VALUES (_employee_id, 'reactivation', CURRENT_DATE, 'reactivated_from_archive', 'applied', now());
END;
$$;

REVOKE ALL ON FUNCTION public.send_contract_for_signature(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sign_employer_contract(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sign_my_contract(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_employee_offboarding(uuid, date, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reactivate_employee(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_contract_for_signature(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sign_employer_contract(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sign_my_contract(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_employee_offboarding(uuid, date, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reactivate_employee(uuid) TO authenticated, service_role;