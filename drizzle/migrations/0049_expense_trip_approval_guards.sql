CREATE OR REPLACE FUNCTION public.guard_budget_expense_approval_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.approval_threshold := 1000;
      NEW.approved_by := NULL;
      NEW.approved_at := NULL;
    ELSE
      NEW.approval_threshold := OLD.approval_threshold;
      NEW.approved_by := OLD.approved_by;
      NEW.approved_at := OLD.approved_at;
      IF NEW.status = 'approved' AND OLD.status IS DISTINCT FROM 'approved' THEN
        NEW.status := 'pending';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_budget_expense_approval_fields() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER a_budget_expense_approval_guard
BEFORE INSERT OR UPDATE ON public.budget_expenses
FOR EACH ROW EXECUTE FUNCTION public.guard_budget_expense_approval_fields();

CREATE OR REPLACE FUNCTION public.guard_expense_trip_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  NEW.status := 'pending';
  IF TG_TABLE_NAME = 'business_trip_requests' THEN
    NEW.approved_by := NULL;
    NEW.approved_at := NULL;
    NEW.manager_approved_by := NULL;
    NEW.manager_approved_at := NULL;
    NEW.hr_approved_by := NULL;
    NEW.hr_approved_at := NULL;
    NEW.rejection_reason := NULL;
  ELSIF TG_TABLE_NAME = 'expense_requests' THEN
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.review_notes := NULL;
    NEW.paid_at := NULL;
  ELSIF TG_TABLE_NAME = 'service_trips' THEN
    NEW.approved_at := NULL;
    NEW.rejection_reason := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_expense_trip_insert() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER a_expense_trip_insert_guard BEFORE INSERT ON public.business_trip_requests
FOR EACH ROW EXECUTE FUNCTION public.guard_expense_trip_insert();
CREATE TRIGGER a_expense_trip_insert_guard BEFORE INSERT ON public.expense_requests
FOR EACH ROW EXECUTE FUNCTION public.guard_expense_trip_insert();
CREATE TRIGGER a_expense_trip_insert_guard BEFORE INSERT ON public.service_trips
FOR EACH ROW EXECUTE FUNCTION public.guard_expense_trip_insert();

CREATE TRIGGER trg_prevent_request_self_approval BEFORE UPDATE ON public.business_trip_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_request_self_approval();

CREATE OR REPLACE FUNCTION public.prevent_modify_finalized_business_trip()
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
    RAISE EXCEPTION 'დადასტურებული/უარყოფილი მივლინების შეცვლა ან წაშლა შეუძლებელია' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.prevent_modify_finalized_business_trip() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trg_prevent_modify_finalized_business_trip BEFORE UPDATE OR DELETE ON public.business_trip_requests
FOR EACH ROW EXECUTE FUNCTION public.prevent_modify_finalized_business_trip();