import { dedupeKey } from "./notifyOnce.ts";

export interface DueEmployeeReminder {
  id: string;
  employee_id: string;
  title: string;
  description: string | null;
  remind_at: string;
  created_by: string | null;
  employees: { full_name: string; user_id: string | null } | { full_name: string; user_id: string | null }[] | null;
}

export function buildEmployeeReminderNotifications(reminders: DueEmployeeReminder[]) {
  const rows: (Record<string, unknown> & { dedupe_key: string })[] = [];
  const notifiedReminderIds: string[] = [];

  for (const reminder of reminders) {
    const employee = Array.isArray(reminder.employees) ? reminder.employees[0] : reminder.employees;
    if (!employee) continue;

    const recipients = [...new Set([reminder.created_by, employee.user_id].filter((id): id is string => Boolean(id)))];
    for (const recipient of recipients) {
      const ownReminder = recipient === employee.user_id;
      rows.push({
        title: ownReminder ? "🔔 პირადი შეხსენება" : `🔔 შეხსენება — ${employee.full_name}`,
        message: reminder.description ? `${reminder.title}\n${reminder.description}` : reminder.title,
        type: "reminder",
        target_audience: "specific",
        user_id: recipient,
        created_by: reminder.created_by,
        link: ownReminder ? "/employee-profile#reminders" : `/employees/${reminder.employee_id}?tab=reminders`,
        dedupe_key: dedupeKey("daily-notifications", "employee-reminder", reminder.id, recipient, reminder.remind_at),
      });
    }
    if (recipients.length > 0) notifiedReminderIds.push(reminder.id);
  }

  return { rows, notifiedReminderIds };
}
