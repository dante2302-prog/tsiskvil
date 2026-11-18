export type EmployeeReminderStatus = 'pending' | 'completed' | 'cancelled';
export type EmployeeReminderTiming = 'upcoming' | 'due_today' | 'overdue' | 'completed' | 'cancelled';

export function getReminderTiming(
  reminder: { remind_at: string; status: EmployeeReminderStatus },
  now = new Date(),
): EmployeeReminderTiming {
  if (reminder.status === 'completed') return 'completed';
  if (reminder.status === 'cancelled') return 'cancelled';

  const due = new Date(reminder.remind_at);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

  if (due < startOfToday) return 'overdue';
  if (due < startOfTomorrow) return 'due_today';
  return 'upcoming';
}

export function toLocalDateTimeInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function defaultReminderDateTime(now = new Date()): string {
  const nextHour = new Date(now);
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
  return toLocalDateTimeInput(nextHour);
}
