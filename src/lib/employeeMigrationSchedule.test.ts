import { describe, it, expect } from 'vitest';
import { parseSchedule, buildMigrationRows, suggestMapping } from './employeeMigration';

describe('migration schedule and extra fields', () => {
  it('normalizes both time formats to one schedule', () => {
    expect(parseSchedule('10:00 - 18:00')?.name).toBe('10:00 - 18:00');
    expect(parseSchedule('10:00:00 - 18:00:00')?.name).toBe('10:00 - 18:00');
  });
  it('treats "not specified" as no schedule', () => {
    expect(parseSchedule('მითითებული არ არის')).toBeUndefined();
  });
  it('maps personal id and yes/no flags', () => {
    const headers = ['სახელი და გვარი', 'ელ. ფოსტა', 'პოზიცია', 'პირადი ნომერი', 'შშმპ', 'გრაფიკის ტიპი'];
    const [row] = buildMigrationRows({ name: 's', headers, rows: [['დავით ჩხეიძე', 'd@x.ge', 'IT', '59001002345', 'კი', '10:00:00 - 18:00:00']] }, suggestMapping(headers));
    expect(row.errors).toEqual([]);
    expect(row.extras.personal_id).toBe('59001002345');
    expect(row.extras.has_disability).toBe(true);
    expect(row.schedule?.start).toBe('10:00');
  });
});
