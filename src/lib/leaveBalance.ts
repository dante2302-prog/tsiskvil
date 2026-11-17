// Leave balance helpers (Georgian Labour Code): paid leave counts working days
// (Mon–Fri), unpaid leave counts calendar days. Pure functions — unit tested.

export const PAID_LEAVE_TYPES = ['paid', 'annual'];
export const UNPAID_LEAVE_TYPES = ['unpaid'];
export const DEFAULT_ANNUAL_QUOTA = 24;
export const DEFAULT_UNPAID_QUOTA = 15;

const parse = (d: string) => {
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
};

export function countWorkingDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = parse(start), e = parse(end);
  if (e < s) return 0;
  let n = 0;
  for (const d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) n++;
  }
  return n;
}

export function countCalendarDays(start: string, end: string): number {
  if (!start || !end) return 0;
  const diff = (parse(end).getTime() - parse(start).getTime()) / 86400000;
  return diff < 0 ? 0 : diff + 1;
}

export function requestedLeaveDays(leaveType: string, start: string, end: string): number {
  return UNPAID_LEAVE_TYPES.includes(leaveType) ? countCalendarDays(start, end) : countWorkingDays(start, end);
}

export interface BalanceRow {
  remaining_days: number;
  unpaid_remaining_days: number;
  imported_at: string | null;
}
export interface RequestRow {
  leave_type: string;
  start_date: string;
  end_date: string;
  status: string;
  created_at: string;
}

/** Imported balance minus approved/pending requests created after the import (no double counting). */
export function availableLeaveDays(kind: 'paid' | 'unpaid', balance: BalanceRow | null, requests: RequestRow[], year: number): number {
  const types = kind === 'paid' ? PAID_LEAVE_TYPES : UNPAID_LEAVE_TYPES;
  const base = balance
    ? Number(kind === 'paid' ? balance.remaining_days : balance.unpaid_remaining_days)
    : kind === 'paid' ? DEFAULT_ANNUAL_QUOTA : DEFAULT_UNPAID_QUOTA;
  const since = balance?.imported_at ? new Date(balance.imported_at).getTime() : null;
  const used = requests
    .filter(r => types.includes(r.leave_type) && (r.status === 'approved' || r.status === 'pending'))
    .filter(r => r.start_date.slice(0, 4) === String(year))
    .filter(r => since === null || new Date(r.created_at).getTime() > since)
    .reduce((s, r) => s + requestedLeaveDays(r.leave_type, r.start_date, r.end_date), 0);
  return Math.round((base - used) * 100) / 100;
}

const norm = (s: string) => s.toLocaleLowerCase('ka').replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();

/** Match "სახელი გვარი" / "გვარი სახელი" / initials ("გ. ბერიძე") case-insensitively. */
export function matchEmployeeByName<T extends { id: string; full_name: string }>(name: string, employees: T[]): T | null {
  const parts = norm(name).split(' ').filter(Boolean);
  if (!parts.length) return null;
  const key = [...parts].sort().join(' ');
  const exact = employees.filter(e => [...norm(e.full_name).split(' ')].sort().join(' ') === key);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const hits = employees.filter(e => {
    const ep = norm(e.full_name).split(' ');
    if (ep.length !== parts.length) return false;
    const pool = [...ep];
    return parts.every(p => {
      const i = pool.findIndex(x => x === p || (p.length <= 2 && x.startsWith(p)) || (x.length <= 2 && p.startsWith(x)));
      if (i < 0) return false;
      pool.splice(i, 1);
      return true;
    });
  });
  return hits.length === 1 ? hits[0] : null;
}

/** Official T-13 cell symbols for leave days. */
export function leaveSymbol(leaveType: string): string {
  if (UNPAID_LEAVE_TYPES.includes(leaveType)) return 'უხ';
  if (leaveType === 'sick') return 'ბ';
  return 'შვ';
}
export function leaveDayStatus(leaveType: string): 'vacation' | 'unpaid_leave' | 'sick_leave' {
  if (UNPAID_LEAVE_TYPES.includes(leaveType)) return 'unpaid_leave';
  if (leaveType === 'sick') return 'sick_leave';
  return 'vacation';
}
