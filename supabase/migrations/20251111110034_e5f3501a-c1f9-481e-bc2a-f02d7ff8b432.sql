-- Add break_duration and no_break columns to work_schedules table
ALTER TABLE work_schedules
ADD COLUMN break_duration INTEGER,
ADD COLUMN no_break BOOLEAN DEFAULT false;