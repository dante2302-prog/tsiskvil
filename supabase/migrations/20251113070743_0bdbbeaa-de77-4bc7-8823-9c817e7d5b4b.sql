-- Add expense tracking columns to job_vacancies table
ALTER TABLE job_vacancies 
ADD COLUMN IF NOT EXISTS ad_budget NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS social_media_budget NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_spent NUMERIC GENERATED ALWAYS AS (COALESCE(ad_budget, 0) + COALESCE(social_media_budget, 0)) STORED;