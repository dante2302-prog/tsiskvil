-- Step 1: Drop existing constraints
ALTER TABLE schedule_templates DROP CONSTRAINT IF EXISTS schedule_templates_schedule_type_check;
ALTER TABLE work_schedules DROP CONSTRAINT IF EXISTS work_schedules_schedule_type_check;

-- Step 2: Update data in schedule_templates
-- Convert variable/shift types to 'shifts'
UPDATE schedule_templates 
SET schedule_type = 'shifts'
WHERE schedule_type IN ('variable', 'shift', 'flexible', 'ცვლადი');

-- Convert fixed types - split evenly between fixed_1 and fixed_2
WITH ranked_templates AS (
  SELECT 
    id,
    ROW_NUMBER() OVER (ORDER BY created_at) as rn,
    COUNT(*) OVER () as total_count
  FROM schedule_templates
  WHERE schedule_type IN ('fixed', 'ფიქსირებული')
)
UPDATE schedule_templates st
SET schedule_type = CASE 
  WHEN rt.rn <= (rt.total_count / 2.0) THEN 'fixed_1'
  ELSE 'fixed_2'
END
FROM ranked_templates rt
WHERE st.id = rt.id;

-- Keep timesheet as is, but ensure it's the correct value
UPDATE schedule_templates 
SET schedule_type = 'timesheet'
WHERE schedule_type IN ('ტაბელური', 'tabular');

-- Step 3: Update data in work_schedules
UPDATE work_schedules 
SET schedule_type = 'shifts'
WHERE schedule_type IN ('variable', 'shift', 'flexible', 'ცვლადი');

WITH ranked_schedules AS (
  SELECT 
    id,
    ROW_NUMBER() OVER (ORDER BY created_at) as rn,
    COUNT(*) OVER () as total_count
  FROM work_schedules
  WHERE schedule_type IN ('fixed', 'ფიქსირებული')
)
UPDATE work_schedules ws
SET schedule_type = CASE 
  WHEN rs.rn <= (rs.total_count / 2.0) THEN 'fixed_1'
  ELSE 'fixed_2'
END
FROM ranked_schedules rs
WHERE ws.id = rs.id;

UPDATE work_schedules 
SET schedule_type = 'timesheet'
WHERE schedule_type IN ('ტაბელური', 'tabular');

-- Step 4: Add new constraints with updated allowed values
ALTER TABLE schedule_templates 
ADD CONSTRAINT schedule_templates_schedule_type_check 
CHECK (schedule_type IN ('fixed_1', 'fixed_2', 'timesheet', 'shifts'));

ALTER TABLE work_schedules 
ADD CONSTRAINT work_schedules_schedule_type_check 
CHECK (schedule_type IN ('fixed_1', 'fixed_2', 'timesheet', 'shifts'));