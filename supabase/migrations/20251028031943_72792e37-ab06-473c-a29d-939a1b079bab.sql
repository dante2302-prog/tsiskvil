-- Enable pg_cron extension for scheduled jobs
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension for HTTP requests
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Create a cron job to run auto-attendance function every day at 9:00 AM
-- This will automatically register attendance for all active employees
SELECT cron.schedule(
  'daily-auto-attendance',
  '0 9 * * *', -- At 9:00 AM every day
  $$
  SELECT
    net.http_post(
        url:='https://kiurxtmqgcjhxjvvynab.supabase.co/functions/v1/auto-attendance',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtpdXJ4dG1xZ2NqaHhqdnZ5bmFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjEwNjQ1MTQsImV4cCI6MjA3NjY0MDUxNH0.6v-iocqHkNc7UN6-N2ZiduPdSpIHr4M7G5J_WzwQKEU"}'::jsonb,
        body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);