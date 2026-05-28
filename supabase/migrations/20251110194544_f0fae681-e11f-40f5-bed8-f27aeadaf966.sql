-- Fix function to avoid updating generated column variance on budget_plans
CREATE OR REPLACE FUNCTION public.update_budget_actual_from_expenses()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  related_budget_id UUID;
  total_expenses NUMERIC;
BEGIN
  -- Find matching budget plan based on category, department, fiscal year, and quarter
  IF TG_OP = 'DELETE' THEN
    SELECT id INTO related_budget_id
    FROM budget_plans
    WHERE category = OLD.category
      AND COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(OLD.department_id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND fiscal_year = OLD.fiscal_year
      AND COALESCE(fiscal_quarter, 0) = COALESCE(OLD.fiscal_quarter, 0)
    LIMIT 1;
  ELSE
    SELECT id INTO related_budget_id
    FROM budget_plans
    WHERE category = NEW.category
      AND COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(NEW.department_id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND fiscal_year = NEW.fiscal_year
      AND COALESCE(fiscal_quarter, 0) = COALESCE(NEW.fiscal_quarter, 0)
    LIMIT 1;
  END IF;

  -- If matching budget found, calculate total expenses and update actual_amount
  IF related_budget_id IS NOT NULL THEN
    SELECT COALESCE(SUM(amount), 0) INTO total_expenses
    FROM budget_expenses
    WHERE category = CASE WHEN TG_OP = 'DELETE' THEN OLD.category ELSE NEW.category END
      AND COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid) = 
          COALESCE(CASE WHEN TG_OP = 'DELETE' THEN OLD.department_id ELSE NEW.department_id END, '00000000-0000-0000-0000-000000000000'::uuid)
      AND fiscal_year = CASE WHEN TG_OP = 'DELETE' THEN OLD.fiscal_year ELSE NEW.fiscal_year END
      AND COALESCE(fiscal_quarter, 0) = COALESCE(CASE WHEN TG_OP = 'DELETE' THEN OLD.fiscal_quarter ELSE NEW.fiscal_quarter END, 0)
      AND (TG_OP != 'DELETE' OR id != OLD.id);

    UPDATE budget_plans
    SET 
      actual_amount = total_expenses,
      updated_at = NOW()
    WHERE id = related_budget_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$;