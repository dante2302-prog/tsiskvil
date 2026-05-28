
-- წავშალოთ schedule_type-ის check constraint work_schedules ცხრილიდან
-- რათა დავუშვათ ნებისმიერი schedule_type (მათ შორის custom შაბლონებიდან)

ALTER TABLE public.work_schedules 
DROP CONSTRAINT IF EXISTS work_schedules_schedule_type_check;
