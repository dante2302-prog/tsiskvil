// Idempotent notification inserts for scheduled jobs.
// Each row gets a dedupe_key unique per job/type/subject/recipient/Tbilisi date,
// so running a job twice on the same day never creates duplicates.

export function dedupeKey(job: string, type: string, subject: string, recipient: string, tbDate: string): string {
  return [job, type, subject, recipient, tbDate].join(":");
}

type Inserter = {
  from(table: string): {
    upsert(rows: Record<string, unknown>[], opts: { onConflict: string; ignoreDuplicates: boolean }): PromiseLike<{ error: unknown }>;
  };
};

export async function insertNotificationsOnce(
  supabase: Inserter,
  rows: (Record<string, unknown> & { dedupe_key: string })[],
): Promise<{ error: unknown }> {
  if (rows.length === 0) return { error: null };
  // De-duplicate within the batch too (same recipient twice in one run).
  const unique = [...new Map(rows.map((r) => [r.dedupe_key, r])).values()];
  return await supabase.from("notifications").upsert(unique, { onConflict: "dedupe_key", ignoreDuplicates: true });
}
