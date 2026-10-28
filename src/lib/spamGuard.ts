/** Bot protection for public forms: hidden honeypot field + minimum fill time. */
export const HONEYPOT_FIELD = "company_website";
export const MIN_FILL_MS = 3000;

export function isLikelyBot(honeypot: unknown, openedAt: number, now = Date.now()): boolean {
  if (typeof honeypot === "string" && honeypot.trim() !== "") return true;
  return now - openedAt < MIN_FILL_MS;
}
