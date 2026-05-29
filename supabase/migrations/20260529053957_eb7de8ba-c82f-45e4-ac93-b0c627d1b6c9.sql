
-- ============================================
-- Stage 1: Gamification critical fixes
-- ============================================

-- 1. Drop legacy duplicate columns on employee_points
ALTER TABLE public.employee_points DROP COLUMN IF EXISTS points_available;
ALTER TABLE public.employee_points DROP COLUMN IF EXISTS points_awarded;
ALTER TABLE public.employee_points DROP COLUMN IF EXISTS points_received;

-- Ensure required columns have sane defaults
ALTER TABLE public.employee_points
  ALTER COLUMN current_points SET DEFAULT 0,
  ALTER COLUMN total_earned SET DEFAULT 0,
  ALTER COLUMN total_spent SET DEFAULT 0,
  ALTER COLUMN level SET DEFAULT 1;

-- 2. Auto-update level whenever total_earned changes (1 level / 1000 pts)
CREATE OR REPLACE FUNCTION public.update_employee_level()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.level := GREATEST(1, (COALESCE(NEW.total_earned, 0) / 1000) + 1);
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_update_employee_level ON public.employee_points;
CREATE TRIGGER trg_update_employee_level
  BEFORE INSERT OR UPDATE OF total_earned ON public.employee_points
  FOR EACH ROW
  EXECUTE FUNCTION public.update_employee_level();

-- 3. Central award_points function (used by triggers + edge functions)
CREATE OR REPLACE FUNCTION public.award_points(
  _employee_id uuid,
  _amount integer,
  _reason_type text,
  _reason text DEFAULT NULL,
  _reference_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _amount IS NULL OR _amount = 0 THEN
    RETURN;
  END IF;

  -- Upsert balance row
  INSERT INTO public.employee_points (employee_id, current_points, total_earned, total_spent, level)
  VALUES (
    _employee_id,
    GREATEST(0, _amount),
    GREATEST(0, _amount),
    CASE WHEN _amount < 0 THEN -_amount ELSE 0 END,
    1
  )
  ON CONFLICT (employee_id) DO UPDATE
    SET current_points = public.employee_points.current_points + _amount,
        total_earned = public.employee_points.total_earned + GREATEST(0, _amount),
        total_spent = public.employee_points.total_spent + CASE WHEN _amount < 0 THEN -_amount ELSE 0 END,
        updated_at = now();

  -- Audit log
  INSERT INTO public.point_transactions (
    employee_id, points, transaction_type, reason, reason_type, reference_id
  ) VALUES (
    _employee_id,
    _amount,
    CASE WHEN _amount >= 0 THEN 'earned' ELSE 'spent' END,
    COALESCE(_reason, _reason_type),
    _reason_type,
    _reference_id
  );
END;
$$;

-- 4. Atomic reward redemption (decrements balance + logs txn + creates redemption)
CREATE OR REPLACE FUNCTION public.redeem_reward(_reward_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _employee_id uuid;
  _reward record;
  _balance integer;
  _redemption_id uuid;
BEGIN
  -- Resolve employee from auth.uid()
  SELECT id INTO _employee_id
  FROM public.employees
  WHERE user_id = auth.uid()
  LIMIT 1;

  IF _employee_id IS NULL THEN
    RAISE EXCEPTION 'EMPLOYEE_NOT_FOUND';
  END IF;

  -- Load reward (must be active, in stock)
  SELECT * INTO _reward
  FROM public.reward_catalog
  WHERE id = _reward_id AND is_active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REWARD_NOT_AVAILABLE';
  END IF;

  IF _reward.stock_quantity IS NOT NULL AND _reward.stock_quantity <= 0 THEN
    RAISE EXCEPTION 'OUT_OF_STOCK';
  END IF;

  -- Check balance
  SELECT current_points INTO _balance
  FROM public.employee_points
  WHERE employee_id = _employee_id
  FOR UPDATE;

  IF _balance IS NULL OR _balance < _reward.points_cost THEN
    RAISE EXCEPTION 'INSUFFICIENT_POINTS';
  END IF;

  -- Decrement balance (no level change because total_earned isn't touched)
  UPDATE public.employee_points
  SET current_points = current_points - _reward.points_cost,
      total_spent    = total_spent    + _reward.points_cost,
      updated_at     = now()
  WHERE employee_id = _employee_id;

  -- Decrement stock if tracked
  IF _reward.stock_quantity IS NOT NULL THEN
    UPDATE public.reward_catalog
    SET stock_quantity = stock_quantity - 1,
        updated_at = now()
    WHERE id = _reward_id;
  END IF;

  -- Create redemption
  INSERT INTO public.reward_redemptions (
    employee_id, reward_id, points_spent, status
  ) VALUES (
    _employee_id, _reward_id, _reward.points_cost, 'pending'
  ) RETURNING id INTO _redemption_id;

  -- Audit txn
  INSERT INTO public.point_transactions (
    employee_id, points, transaction_type, reason, reason_type, reference_id
  ) VALUES (
    _employee_id, -_reward.points_cost, 'spent',
    'ჯილდოს გაცვლა: ' || _reward.name, 'reward_redemption', _redemption_id
  );

  RETURN jsonb_build_object(
    'redemption_id', _redemption_id,
    'remaining_points', _balance - _reward.points_cost
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.award_points(uuid, integer, text, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.redeem_reward(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_employee_level() TO authenticated, service_role;

-- 5. Backfill levels on existing rows
UPDATE public.employee_points
SET level = GREATEST(1, (COALESCE(total_earned, 0) / 1000) + 1)
WHERE level IS NULL OR level < 1;
