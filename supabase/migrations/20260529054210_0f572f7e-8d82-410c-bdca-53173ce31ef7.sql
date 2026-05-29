
-- ============================================
-- Stage 2: Auto-award point triggers
-- ============================================

-- 1. Training completion → 100 pts
CREATE OR REPLACE FUNCTION public.gamify_training_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE')
     AND NEW.status = 'completed'
     AND COALESCE(OLD.status, '') <> 'completed' THEN

    -- Skip if already awarded for this enrollment
    IF NOT EXISTS (
      SELECT 1 FROM public.point_transactions
      WHERE reason_type = 'training_completed' AND reference_id = NEW.id
    ) THEN
      PERFORM public.award_points(
        NEW.employee_id,
        100,
        'training_completed',
        'ტრენინგის წარმატებით დასრულება',
        NEW.id
      );
      PERFORM public.check_and_award_badges(NEW.employee_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Performance review high rating → 75 pts
CREATE OR REPLACE FUNCTION public.gamify_performance_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE')
     AND NEW.status IN ('completed','acknowledged','reviewed')
     AND COALESCE(NEW.overall_rating, 0) >= 4.5
     AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.overall_rating IS DISTINCT FROM NEW.overall_rating) THEN

    IF NOT EXISTS (
      SELECT 1 FROM public.point_transactions
      WHERE reason_type = 'goal_achieved' AND reference_id = NEW.id
    ) THEN
      PERFORM public.award_points(
        NEW.employee_id,
        75,
        'goal_achieved',
        'მაღალი შეფასება (' || NEW.overall_rating || ')',
        NEW.id
      );
      PERFORM public.check_and_award_badges(NEW.employee_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 3. Goal completed → 150 pts
CREATE OR REPLACE FUNCTION public.gamify_goal_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE')
     AND NEW.status IN ('completed','achieved')
     AND COALESCE(OLD.status, '') NOT IN ('completed','achieved') THEN

    IF NOT EXISTS (
      SELECT 1 FROM public.point_transactions
      WHERE reason_type = 'goal_achieved' AND reference_id = NEW.id
    ) THEN
      PERFORM public.award_points(
        NEW.employee_id,
        150,
        'goal_achieved',
        'მიზნის მიღწევა: ' || COALESCE(NEW.title, ''),
        NEW.id
      );
      PERFORM public.check_and_award_badges(NEW.employee_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 4. Task completion → 10 pts (+5 if on time)
CREATE OR REPLACE FUNCTION public.gamify_task_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _emp_id uuid;
  _amount integer := 10;
BEGIN
  IF (TG_OP = 'UPDATE')
     AND NEW.status IN ('done','completed','approved')
     AND COALESCE(OLD.status, '') NOT IN ('done','completed','approved')
     AND NEW.assigned_to IS NOT NULL THEN

    SELECT id INTO _emp_id FROM public.employees WHERE user_id = NEW.assigned_to LIMIT 1;
    IF _emp_id IS NULL THEN RETURN NEW; END IF;

    -- Bonus if completed on or before due date
    IF NEW.due_date IS NOT NULL AND CURRENT_DATE <= NEW.due_date THEN
      _amount := 15;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.point_transactions
      WHERE reason_type = 'task_completed' AND reference_id = NEW.id
    ) THEN
      PERFORM public.award_points(
        _emp_id,
        _amount,
        'task_completed',
        'დავალების შესრულება: ' || COALESCE(NEW.title, ''),
        NEW.id
      );
      PERFORM public.check_and_award_badges(_emp_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- task_completed not in original CHECK constraint — extend it
DO $$
BEGIN
  ALTER TABLE public.point_transactions DROP CONSTRAINT IF EXISTS point_transactions_reason_type_check;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE public.point_transactions
  ADD CONSTRAINT point_transactions_reason_type_check
  CHECK (reason_type IN (
    'perfect_attendance','training_completed','peer_recognition','goal_achieved',
    'anniversary','team_challenge','admin_adjustment','reward_redemption',
    'task_completed','onboarding_completed','challenge_won','badge_earned','manual'
  ));

-- 5. Peer recognition → 25 pts to recipient (use recognitions.points_awarded if > 0)
CREATE OR REPLACE FUNCTION public.gamify_recognition()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _amount integer;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.recipient_id IS NOT NULL THEN
    _amount := GREATEST(25, COALESCE(NEW.points_awarded, 0));

    PERFORM public.award_points(
      NEW.recipient_id,
      _amount,
      'peer_recognition',
      'მიღებული აღიარება: ' || COALESCE(NEW.title, ''),
      NEW.id
    );
    PERFORM public.check_and_award_badges(NEW.recipient_id);
  END IF;
  RETURN NEW;
END;
$$;

-- 6. Onboarding completion → 200 pts
CREATE OR REPLACE FUNCTION public.gamify_onboarding_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE')
     AND NEW.status = 'completed'
     AND COALESCE(OLD.status, '') <> 'completed' THEN

    IF NOT EXISTS (
      SELECT 1 FROM public.point_transactions
      WHERE reason_type = 'onboarding_completed' AND reference_id = NEW.id
    ) THEN
      PERFORM public.award_points(
        NEW.employee_id,
        200,
        'onboarding_completed',
        'Onboarding-ის წარმატებით დასრულება',
        NEW.id
      );
      PERFORM public.check_and_award_badges(NEW.employee_id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Stub for check_and_award_badges (full implementation in Stage 3)
CREATE OR REPLACE FUNCTION public.check_and_award_badges(_employee_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _badge record;
  _stat_value integer;
BEGIN
  FOR _badge IN
    SELECT b.id, b.criteria_type, b.criteria_value
    FROM public.badges b
    WHERE b.is_active = true
      AND NOT EXISTS (
        SELECT 1 FROM public.employee_badges eb
        WHERE eb.badge_id = b.id AND eb.employee_id = _employee_id
      )
  LOOP
    _stat_value := 0;
    IF _badge.criteria_type = 'perfect_attendance' THEN
      SELECT COUNT(*) INTO _stat_value FROM public.point_transactions
      WHERE employee_id = _employee_id AND reason_type = 'perfect_attendance';
    ELSIF _badge.criteria_type = 'training_completed' THEN
      SELECT COUNT(*) INTO _stat_value FROM public.point_transactions
      WHERE employee_id = _employee_id AND reason_type = 'training_completed';
    ELSIF _badge.criteria_type = 'recognitions_received' THEN
      SELECT COUNT(*) INTO _stat_value FROM public.recognitions WHERE recipient_id = _employee_id;
    ELSIF _badge.criteria_type = 'recognitions_given' THEN
      SELECT COUNT(*) INTO _stat_value FROM public.recognitions WHERE recognizer_id = _employee_id;
    ELSIF _badge.criteria_type = 'total_points' THEN
      SELECT COALESCE(total_earned, 0) INTO _stat_value FROM public.employee_points WHERE employee_id = _employee_id;
    ELSIF _badge.criteria_type = 'goals_achieved' THEN
      SELECT COUNT(*) INTO _stat_value FROM public.point_transactions
      WHERE employee_id = _employee_id AND reason_type = 'goal_achieved';
    ELSIF _badge.criteria_type = 'tasks_completed' THEN
      SELECT COUNT(*) INTO _stat_value FROM public.point_transactions
      WHERE employee_id = _employee_id AND reason_type = 'task_completed';
    ELSIF _badge.criteria_type = 'years_of_service' THEN
      SELECT EXTRACT(YEAR FROM age(CURRENT_DATE, hire_date))::int INTO _stat_value
      FROM public.employees WHERE id = _employee_id;
    END IF;

    IF _stat_value >= _badge.criteria_value THEN
      INSERT INTO public.employee_badges (employee_id, badge_id)
      VALUES (_employee_id, _badge.id)
      ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.check_and_award_badges(uuid) TO authenticated, service_role;

-- Attach triggers
DROP TRIGGER IF EXISTS trg_gamify_training ON public.training_enrollments;
CREATE TRIGGER trg_gamify_training
  AFTER UPDATE ON public.training_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.gamify_training_completion();

DROP TRIGGER IF EXISTS trg_gamify_review ON public.performance_reviews;
CREATE TRIGGER trg_gamify_review
  AFTER UPDATE ON public.performance_reviews
  FOR EACH ROW EXECUTE FUNCTION public.gamify_performance_review();

DROP TRIGGER IF EXISTS trg_gamify_goal ON public.employee_goals;
CREATE TRIGGER trg_gamify_goal
  AFTER UPDATE ON public.employee_goals
  FOR EACH ROW EXECUTE FUNCTION public.gamify_goal_completion();

DROP TRIGGER IF EXISTS trg_gamify_task ON public.tasks;
CREATE TRIGGER trg_gamify_task
  AFTER UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.gamify_task_completion();

DROP TRIGGER IF EXISTS trg_gamify_recognition ON public.recognitions;
CREATE TRIGGER trg_gamify_recognition
  AFTER INSERT ON public.recognitions
  FOR EACH ROW EXECUTE FUNCTION public.gamify_recognition();

DROP TRIGGER IF EXISTS trg_gamify_onboarding ON public.employee_onboarding;
CREATE TRIGGER trg_gamify_onboarding
  AFTER UPDATE ON public.employee_onboarding
  FOR EACH ROW EXECUTE FUNCTION public.gamify_onboarding_completion();
