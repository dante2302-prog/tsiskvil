// Generate read-only SQL for a FRESH instance BEFORE its wizard.
// Never runs queries, copies rows, seeds data, or changes the committed security baseline.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export function buildEmptyCheck(tables) {
  const names = new Set();
  for (const entry of tables) {
    if (!/^[a-z][a-z0-9_]*$/.test(entry.table) || names.has(entry.table)) throw new Error('Invalid table inventory');
    if (!['empty', 'reference', 'review_required'].includes(entry.classification)) throw new Error('Unclassified table');
    names.add(entry.table);
  }
  const counts = tables.filter(entry => entry.classification === 'empty')
    .map(entry => `SELECT '${entry.table}' AS table_name, count(*) AS row_count FROM public."${entry.table}"`);
  return `-- FRESH INSTANCE ONLY, BEFORE SETUP. All listed counts must be zero.\n-- Counts disclose no personal values. Unknown tables require review.\n${counts.join('\nUNION ALL\n')}\nORDER BY table_name;\n\nSELECT count(*) AS auth_user_count FROM auth.users;\nSELECT count(*) AS stored_file_count FROM storage.objects;\nSELECT public.has_any_admin() AS setup_closed;\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inventory = JSON.parse(readFileSync(new URL('./remix-table-classification.json', import.meta.url), 'utf8'));
  process.stdout.write(buildEmptyCheck(inventory.tables));
}
