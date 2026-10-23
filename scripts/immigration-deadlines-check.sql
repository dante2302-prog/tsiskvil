-- Read-only checks for the deployed daily notification rules. Every row must pass.
SELECT 'day 36 has no receipt reminder' AS rule,
  NOT EXISTS (SELECT 1 FROM public.immigration_deadline_alerts('2026-10-01', true, false, NULL, '2026-11-06') WHERE event_key = 'residence_receipt') AS passed
UNION ALL SELECT 'day 37 reminds three days early',
  EXISTS (SELECT 1 FROM public.immigration_deadline_alerts('2026-10-01', true, false, NULL, '2026-11-07') WHERE event_key = 'residence_receipt' AND severity = 'warning' AND due_date = '2026-11-10')
UNION ALL SELECT 'day 40 is critical',
  EXISTS (SELECT 1 FROM public.immigration_deadline_alerts('2026-10-01', true, false, NULL, '2026-11-10') WHERE event_key = 'residence_receipt' AND severity = 'critical' AND due_date = '2026-11-10')
UNION ALL SELECT 'overdue repeats',
  EXISTS (SELECT 1 FROM public.immigration_deadline_alerts('2026-10-01', true, false, NULL, '2026-11-11') WHERE event_key = 'residence_receipt' AND severity = 'critical')
UNION ALL SELECT 'received stops reminder',
  NOT EXISTS (SELECT 1 FROM public.immigration_deadline_alerts('2026-10-01', true, true, NULL, '2026-11-10') WHERE event_key = 'residence_receipt')
UNION ALL SELECT 'unsubmitted application does not suppress receipt reminder',
  (SELECT count(*) = 2 FROM public.immigration_deadline_alerts('2026-10-01', false, false, NULL, '2026-11-07'));