-- Add various work schedule templates
INSERT INTO public.schedule_templates (name, schedule_type, start_time, end_time, break_duration, no_break, weekly_hours, work_days, is_default) VALUES
-- Part-time schedules
('შემცირებული გრაფიკი (20 საათი)', 'fixed', '09:00', '13:00', 0, true, 20, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),
('შემცირებული გრაფიკი (30 საათი)', 'fixed', '09:00', '15:00', 30, false, 30, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- Extended hours
('გაფართოებული გრაფიკი (48 საათი)', 'fixed', '08:00', '18:00', 60, false, 48, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], false),

-- Flexible schedule
('მოქნილი გრაფიკი (40 საათი)', 'fixed', '10:00', '19:00', 60, false, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- No break schedule
('შესვენების გარეშე (35 საათი)', 'fixed', '09:00', '16:00', 0, true, 35, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- Short break
('მოკლე შესვენება (40 საათი)', 'fixed', '09:00', '17:30', 30, false, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- Early shift
('ადრეული ცვლა', 'shift', '06:00', '14:00', 30, false, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- Late shift
('გვიან ცვლა', 'shift', '14:00', '22:00', 30, false, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- Night shift
('ღამის ცვლა', 'shift', '22:00', '06:00', 30, false, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),

-- Weekend work
('შაბათ-კვირა სამუშაო', 'shift', '09:00', '18:00', 60, false, 16, ARRAY['saturday', 'sunday'], false),

-- 4-day work week
('4-დღიანი სამუშაო კვირა', 'fixed', '08:00', '18:00', 60, false, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday'], false)

ON CONFLICT DO NOTHING;