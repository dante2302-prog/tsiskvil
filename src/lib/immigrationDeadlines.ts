export const APPLY_WINDOW_DAYS = 10;
export const RECEIVE_WINDOW_DAYS = 40;
export const WARN_DAYS = 3;
export const EXPIRY_WARN_DAYS = 30;

export interface ImmigrationRecord {
  work_permit_rejected?: boolean;
  work_permit_reapplied_at?: string | null;
  residence_rejected?: boolean;
  residence_reapplied_at?: string | null;
  work_permit_received_at: string | null;
  residence_applied: boolean;
  residence_applied_at: string | null;
  residence_received: boolean;
  residence_expires_at: string | null;
}

export type ImmigrationLevel = "ok" | "warning" | "critical" | "none";
export type ImmigrationStage = "await_permit" | "rejected_pending_reapply" | "reapplied" | "residence_rejected_pending_reapply" | "residence_reapplied" | "apply_residence" | "await_residence" | "expiry" | "done";

export interface ImmigrationStatus {
  level: ImmigrationLevel;
  stage: ImmigrationStage;
  dueDate: string | null;
  daysLeft: number | null;
}

const DAY = 86400000;
const toDate = (s: string) => new Date(s.slice(0, 10) + "T00:00:00Z");
const addDays = (s: string, n: number) => new Date(toDate(s).getTime() + n * DAY).toISOString().slice(0, 10);
const diff = (due: string, today: string) => Math.round((toDate(due).getTime() - toDate(today).getTime()) / DAY);

const levelFor = (left: number): ImmigrationLevel => (left < 0 ? "critical" : left <= WARN_DAYS ? "warning" : "ok");

export function immigrationStatus(r: ImmigrationRecord, today: string = new Date().toISOString().slice(0, 10)): ImmigrationStatus {
  if (!r.work_permit_received_at && r.work_permit_rejected) {
    return r.work_permit_reapplied_at
      ? { level: "ok", stage: "reapplied", dueDate: null, daysLeft: null }
      : { level: "warning", stage: "rejected_pending_reapply", dueDate: null, daysLeft: null };
  }
  if (!r.work_permit_received_at) return { level: "none", stage: "await_permit", dueDate: null, daysLeft: null };
  if (!r.residence_received && r.residence_rejected) {
    return r.residence_reapplied_at
      ? { level: "ok", stage: "residence_reapplied", dueDate: null, daysLeft: null }
      : { level: "warning", stage: "residence_rejected_pending_reapply", dueDate: null, daysLeft: null };
  }
  const receiptDue = addDays(r.work_permit_received_at, RECEIVE_WINDOW_DAYS);
  const receiptLeft = diff(receiptDue, today);
  if (!r.residence_received && receiptLeft <= WARN_DAYS) {
    return { level: receiptLeft <= 0 ? "critical" : "warning", stage: "await_residence", dueDate: receiptDue, daysLeft: receiptLeft };
  }
  if (!r.residence_applied && !r.residence_received) {
    const due = addDays(r.work_permit_received_at, APPLY_WINDOW_DAYS);
    const left = diff(due, today);
    return { level: levelFor(left), stage: "apply_residence", dueDate: due, daysLeft: left };
  }
  if (!r.residence_received) {
    return { level: levelFor(receiptLeft), stage: "await_residence", dueDate: receiptDue, daysLeft: receiptLeft };
  }
  if (r.residence_expires_at) {
    const left = diff(r.residence_expires_at, today);
    const level: ImmigrationLevel = left < 0 ? "critical" : left <= EXPIRY_WARN_DAYS ? "warning" : "ok";
    return { level, stage: "expiry", dueDate: r.residence_expires_at, daysLeft: left };
  }
  return { level: "ok", stage: "done", dueDate: null, daysLeft: null };
}

export const stageLabel: Record<ImmigrationStage, { ka: string; en: string }> = {
  await_permit: { ka: "სამუშაო ნებართვის მოლოდინში", en: "Awaiting work permit" },
  rejected_pending_reapply: { ka: "უარი — ხელახლა შესატანი", en: "Rejected — reapply needed" },
  reapplied: { ka: "ხელმეორედ შეტანილია", en: "Reapplied" },
  residence_rejected_pending_reapply: { ka: "ბინადრობაზე უარი — ხელახლა შესატანი", en: "Residence rejected — reapply needed" },
  residence_reapplied: { ka: "ბინადრობაზე ხელმეორედ შეტანილია", en: "Residence reapplied" },
  apply_residence: { ka: "ბინადრობაზე შესატანი", en: "Residence application due" },
  await_residence: { ka: "ბინადრობის მოლოდინში", en: "Awaiting residence permit" },
  expiry: { ka: "ბინადრობა მოქმედია", en: "Residence valid" },
  done: { ka: "დასრულებული", en: "Completed" },
};
