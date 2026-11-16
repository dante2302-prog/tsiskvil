import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildEmptyCheck } from '../../scripts/remix-empty-check.mjs';

const inventory = JSON.parse(readFileSync('scripts/remix-table-classification.json', 'utf8'));
const byName = new Map<string, string>(inventory.tables.map((entry: { table: string; classification: string }) => [entry.table, entry.classification]));

describe('fresh Remix data boundaries', () => {
  it.each(['employees', 'profiles', 'user_roles', 'companies', 'payroll', 'attendance', 'audit_logs', 'key_results', 'objectives', 'enterprise_api_keys', 'integration_settings'])('%s cannot be seeded as reference data', (table) => {
    expect(byName.get(table)).toBe('empty');
  });
  it.each(['branches', 'departments', 'expense_categories', 'public_holidays', 'per_diem_rates', 'travel_policy_limits'])('%s requires an explicit seed decision', (table) => {
    expect(byName.get(table)).toBe('review_required');
  });
  it('includes all empty tables but not reference/review-required tables in the zero-row query', () => {
    const sql = buildEmptyCheck(inventory.tables);
    for (const entry of inventory.tables) {
      expect(sql.includes(`FROM public."${entry.table}"`)).toBe(entry.classification === 'empty');
    }
  });
  it('checks auth accounts and stored files without selecting their contents', () => {
    const sql = buildEmptyCheck(inventory.tables);
    expect(sql).toContain('SELECT count(*) AS auth_user_count FROM auth.users;');
    expect(sql).toContain('SELECT count(*) AS stored_file_count FROM storage.objects;');
    expect(sql).not.toMatch(/SELECT\s+\*/i);
  });
  it('rejects unknown classifications instead of treating them as references', () => {
    expect(() => buildEmptyCheck([{ table: 'new_table', classification: 'unknown' }])).toThrow('Unclassified table');
  });
  it('rejects unsafe table identifiers', () => {
    expect(() => buildEmptyCheck([{ table: 'users"; DELETE FROM employees;', classification: 'empty' }])).toThrow('Invalid table inventory');
  });
});
