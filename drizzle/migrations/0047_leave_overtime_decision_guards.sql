CREATE OR REPLACE FUNCTION public.prevent_request_self_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status = 'approved'
     AND (NEW.user_id = auth.uid() OR EXISTS (
       SELECT 1 FROM public.employees e
       WHERE e.id = NEW.employee_id AND e.user_id = auth.uid()
     )) THEN
    RAISE EXCEPTION 'საკუთარი მოთხოვნის დამტკიცება დაუშვებელია' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prevent_request_self_approval() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_prevent_request_self_approval
BEFORE UPDATE ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_request_self_approval();
CREATE TRIGGER trg_prevent_request_self_approval
BEFORE UPDATE ON public.overtime_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_request_self_approval();

CREATE OR REPLACE FUNCTION public.prevent_modify_finalized_overtime()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_privileged boolean;
BEGIN
  is_privileged := public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager');
  IF is_privileged THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.status IN ('approved','rejected') THEN
    RAISE EXCEPTION 'დადასტურებული/უარყოფილი ზეგანაკვეთურის შეცვლა ან წაშლა შეუძლებელია' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prevent_modify_finalized_overtime() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_prevent_modify_finalized_overtime
BEFORE UPDATE OR DELETE ON public.overtime_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_modify_finalized_overtime();