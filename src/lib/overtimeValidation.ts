export interface ActualOvertime {
  worked_hours: number;
  planned_hours: number;
  max_overtime: number;
  has_movement: boolean;
  has_open_entry: boolean;
  first_in: string | null;
  last_out: string | null;
}

export type OvertimeCheck =
  | { ok: true }
  | { ok: false; reason: "no_movement" | "open_entry" | "exceeds"; max: number };

/** Strict check: requested overtime may not exceed the actually worked overtime. */
export function checkOvertime(requested: number, actual: ActualOvertime | null): OvertimeCheck {
  if (!actual || !actual.has_movement) return { ok: false, reason: "no_movement", max: 0 };
  if (actual.has_open_entry) return { ok: false, reason: "open_entry", max: Number(actual.max_overtime) };
  const max = Number(actual.max_overtime);
  if (requested > max + 0.001) return { ok: false, reason: "exceeds", max };
  return { ok: true };
}

/** Parses the DB error "OVERTIME_EXCEEDS_ACTUAL:<requested>:<max>". */
export function parseOvertimeError(message?: string): { requested: number; max: number } | null {
  const m = message?.match(/OVERTIME_EXCEEDS_ACTUAL:([\d.]+):([\d.]+)/);
  return m ? { requested: Number(m[1]), max: Number(m[2]) } : null;
}
