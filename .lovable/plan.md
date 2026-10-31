# 400-user test failure: find the cause, then fix it

## What the data shows (last run, 17:38)
- 3,508 requests, 2,013 failed (57%); typical response 4.4 s, slowest ones hit exactly 10 s (the test's time limit).
- The database stayed calm: 28 of 60 connections, only 2 active, before and after.
- The run 7 minutes earlier with the same 400 users passed (p95 95 ms, 0.29% errors).

So the database was not overloaded. The slowdown is most likely between the test runner and the database (the gateway or the runner itself queueing requests), not the app's capacity. That cause is not confirmed yet.

## Steps
1. **Diagnose (read-only):** check database health and slow queries for 17:37–17:38, the runner's logs, and which status codes failed (timeouts vs 429 rate limits vs 5xx). Compare the mode/settings of the passing and failing runs.
2. **Fix by cause:**
   - If the gateway rate-limited (429) or the runner overloaded itself: spread users over more, smaller batches, add ramp-up, and report these failures as "test limit reached", not "app failed".
   - If one query was slow: add the missing index or slim that query.
   - If compute was actually saturated: tell you plainly and offer a larger server size.
3. **Show error types on the load-test page** (timeout / rate limit / server error) so a failed result explains itself.
4. **Verify:** run 200, 300 and 400 users twice each and report real numbers.

## Technical details
- Inspect `load_test_runs` per-scenario results, `supabase--db_health`, `supabase--slow_queries`, `load-test-runner` edge logs, and analytics for PostgREST 429/5xx in that window.
- Changes limited to `load-test-runner`, `src/lib/loadTest.ts`, `src/pages/LoadTest.tsx` (+ an index migration only if a slow query is proven). Tests in `src/lib/loadTest.test.ts`.
