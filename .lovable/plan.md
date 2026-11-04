# Remaining: schedule the 10 background jobs (steps C and D)

Timezone fix (A) and the schedule table (B) are done. What's left is creating the schedules, once these times are approved.

## Schedules (Tbilisi -> UTC)

| Job | Tbilisi | UTC cron |
|---|---|---|
| auto-checkout | daily 23:30 | 30 19 * * * |
| daily-notifications | daily 09:00 | 0 5 * * * |
| attendance-reminders | Mon-Fri 08:45 | 45 4 * * 1-5 |
| auto-lateness-check | Mon-Fri 10:15 | 15 6 * * 1-5 |
| check-missing-schedules | daily 18:00 | 0 14 * * * |
| contract-expiry-notifications | daily 09:30 | 30 5 * * * |
| document-reminders | daily 09:30 | 30 5 * * * |
| overtime-reminder | Mon-Fri 18:30 | 30 14 * * 1-5 |
| calculate-attendance-points | daily 00:15 (scores the day that just ended) | 15 20 * * * |
| compliance-check | Monday 08:00 | 0 4 * * 1 |

## What gets built
1. One migration:
   - New table `cron_run_log` (job_name, started_at, status, http_status). Only Admin/HR can read it; only the server can write to it.
   - For each job: remove any existing job with the same name, then schedule it through the existing whitelisted dispatcher `invoke_background_job`. The dispatcher sends `net.http_post` with the `x-cron-secret` header, read from the private config store. No keys or JWTs go in the SQL.
2. Shared helper `_shared/cronRunLog.ts`, used by all 10 functions. It logs `started`, then `success` or `error` with the HTTP status.
3. A small "Background jobs" panel on the admin DevOps/System page showing each job's last run, status and HTTP code.
4. Tests for the helper, then deploy the 10 functions.

## Manual steps afterwards (D)
- Confirm the `CRON_SECRET` secret is set.
- Sign in as admin and run `configure-background-jobs` once. Rerun it whenever `CRON_SECRET` changes.
- The next day, check the Background jobs panel to see that each job ran.

## Other open items from earlier
- `ENTERPRISE_NOTIFY_EMAIL` secret is not set.
- talentos.space still needs adding to the recovery redirect allow-list.
- Isolated demo dataset (demo login stays blocked until it exists).
