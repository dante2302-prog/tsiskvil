-- Delete all schedule templates except the default one
DELETE FROM public.schedule_templates 
WHERE is_default = false;

-- Update the default schedule name
UPDATE public.schedule_templates 
SET name = 'ფიქსირებული გრაფიკი (40 საათი)'
WHERE is_default = true;

-- Add shift-based and tabular schedules
INSERT INTO public.schedule_templates (name, schedule_type, start_time, end_time, break_duration, no_break, weekly_hours, work_days, is_default) VALUES
('ცვლადი გრაფიკი (ცვლები)', 'shift', NULL, NULL, 0, true, 40, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], false),
('ტაბელური გრაფიკი', 'fixed', NULL, NULL, 0, true, 0, ARRAY['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], false)
ON CONFLICT DO NOTHING;