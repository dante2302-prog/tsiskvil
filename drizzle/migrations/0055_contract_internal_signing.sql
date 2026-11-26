ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS signature_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS sent_for_signature_at timestamptz,
  ADD COLUMN IF NOT EXISTS signed_by_name text;

CREATE OR REPLACE FUNCTION public.send_contract_for_signature(_contract_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; emp_user uuid;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'hr_manager')) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;
  SELECT * INTO c FROM public.contracts WHERE id = _contract_id AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF c.signature_status = 'signed' THEN RAISE EXCEPTION 'already signed'; END IF;
  UPDATE public.contracts SET signature_status='pending', sent_for_signature_at=now(), updated_at=now() WHERE id=_contract_id;
  SELECT user_id INTO emp_user FROM public.employees WHERE id = c.employee_id;
  IF emp_user IS NOT NULL THEN
    INSERT INTO public.notifications(title,message,type,target_audience,user_id,created_by,link)
    VALUES ('ახალი ხელშეკრულება ხელმოსაწერად','თქვენ გაქვთ ახალი ხელშეკრულება ხელმოსაწერად. გთხოვთ, გაეცნოთ პორტალში.','contract','specific',emp_user,auth.uid(),'/portal');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.sign_my_contract(_contract_id uuid, _full_name text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c record; me uuid := public.get_current_employee_id(); nm text := btrim(coalesce(_full_name,'')); r record;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not authorized'; END IF;
  IF length(nm) < 3 OR length(nm) > 120 THEN RAISE EXCEPTION 'invalid name'; END IF;
  SELECT * INTO c FROM public.contracts WHERE id=_contract_id AND employee_id=me AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'not found'; END IF;
  IF c.signature_status <> 'pending' THEN RAISE EXCEPTION 'not pending'; END IF;
  UPDATE public.contracts SET signature_status='signed', signed_at=now(), signed_by_name=nm,
    signature_data = 'internal-portal:' || nm || ':' || now()::text, updated_at=now()
  WHERE id=_contract_id;
  FOR r IN SELECT DISTINCT user_id FROM public.user_roles WHERE role IN ('admin','hr_manager') LOOP
    INSERT INTO public.notifications(title,message,type,target_audience,user_id,link)
    VALUES ('ხელშეკრულება ხელმოწერილია', nm || '-მა ხელი მოაწერა ხელშეკრულებას' || coalesce(' № '||c.contract_number,'') || '.','contract','specific',r.user_id,'/employees/'||c.employee_id||'?tab=contracts');
  END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.send_contract_for_signature(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sign_my_contract(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_contract_for_signature(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sign_my_contract(uuid, text) TO authenticated;