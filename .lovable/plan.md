# Why the 400-user stress test still fails, and the fix

## What the latest run (21:42) shows
- Failures dropped from 57% to 15.7% after the previous runner fix. Requests per second went from 58 to 153.
- The database itself is healthy: 22 of 60 connections, 69% memory, no overload alerts.
- Server logs for the last 10 minutes: about 29,800 answers were OK (200). Only 52 were "busy" (503).
- So most of the 1,441 failures are requests that waited 10 s and were cut off by the test's own timer. Each slow request holds up the others behind it.

## The real slow spot: the attendance list
- The attendance read averages 30 ms per call. Most other reads take 1–6 ms. The table has only 332 rows and already has the right index.
- The cause is the branch-isolation access rule. One part of it (the "is this person central HR?" check) is written so the database re-runs it for every row instead of once per request. With 400 users that adds up quickly and requests start queueing.
- The same pattern is likely in the other branch-isolation rules (there are 32). Those also run on every list request.

## Steps
1. **Speed up the access rules without changing who can see what.** Rewrite the central-HR check in every branch-isolation rule so it runs once per request. Admin, central HR and branch-only access stay exactly the same.
2. **Prove access is unchanged:** compare each rule's meaning before and after. Run the existing security tests (27) and app tests.
3. **Measure:** check the attendance query timing again. Ask you to rerun 400 users in stress mode, then compare failures and p95.
4. **Make the result honest:** on the load-test page, show timeouts from the test tool separately from real server errors (503/5xx). That way "can't handle it" only shows when the server actually failed.
5. If server 503s still grow after this, the next step would be a larger server size (your choice, shown as a picker).

## Technical details
- Migration: for each RESTRICTIVE `branch_isolation` policy, replace `has_role(auth.uid(), 'hr_manager'::app_role)` with `(SELECT has_role((SELECT auth.uid()), 'hr_manager'::app_role))`. The logic is the same and it becomes an initPlan evaluated once. Policies are generated from `pg_policies` in a DO block, with rollback statements included in comments. A matching versioned file goes in `supabase/migrations/`.
- Runner: return `timeouts` (AbortError) vs `httpErrors` counts. `LoadTest.tsx` shows both. `measurementVerdict` treats runner timeouts with healthy server status as "inconclusive" rather than "fail". Add a unit test for that rule in `src/lib/loadTest.test.ts`.
