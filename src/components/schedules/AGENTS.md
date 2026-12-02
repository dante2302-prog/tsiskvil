# Schedule filtering
- Reuse the pure employee matcher and bilingual filter control; keep assignment filters independent and clear selections when they change, so hidden staff cannot receive shifts unintentionally.
- Roster periods and exports share the same dates and filtered employees; page all reads and preserve multiple shifts per cell, so large rosters and cross-month weeks remain complete.
- Day off removes explicitly confirmed planned shift IDs only; never synthesize zero-hour shifts or change attendance, because the existing schema has no separate roster day-off records.