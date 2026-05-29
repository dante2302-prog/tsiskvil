
ALTER TABLE public.badges DROP CONSTRAINT IF EXISTS badges_criteria_type_check;
ALTER TABLE public.badges
  ADD CONSTRAINT badges_criteria_type_check
  CHECK (criteria_type IN (
    'attendance','training','recognition','anniversary','points','custom',
    'perfect_attendance','training_completed','recognitions_received','recognitions_given',
    'total_points','goals_achieved','tasks_completed','years_of_service'
  ));
