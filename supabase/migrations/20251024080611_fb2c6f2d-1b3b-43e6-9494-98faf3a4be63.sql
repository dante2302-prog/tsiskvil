-- Schedule the daily-notifications function to run every day at 9:00 AM
SELECT cron.schedule(
  'daily-notifications-job',
  '0 9 * * *', -- Every day at 9:00 AM
  $$
  SELECT
    net.http_post(
        url:='https://kiurxtmqgcjhxjvvynab.supabase.co/functions/v1/daily-notifications',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtpdXJ4dG1xZ2NqaHhqdnZ5bmFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjEwNjQ1MTQsImV4cCI6MjA3NjY0MDUxNH0.6v-iocqHkNc7UN6-N2ZiduPdSpIHr4M7G5J_WzwQKEU"}'::jsonb,
        body:='{"time": "scheduled"}'::jsonb
    ) as request_id;
  $$
);