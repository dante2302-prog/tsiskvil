export type WorkforceView = "active" | "archive";
export type OffboardingReason = "resignation" | "termination" | "retirement" | "end_of_contract";

export const OFFBOARDING_REASONS: Array<{ value: OffboardingReason; ka: string; en: string }> = [
  { value: "resignation", ka: "გადადგომა", en: "Resignation" },
  { value: "termination", ka: "გათავისუფლება", en: "Termination" },
  { value: "retirement", ka: "პენსიაზე გასვლა", en: "Retirement" },
  { value: "end_of_contract", ka: "ხელშეკრულების ვადის ამოწურვა", en: "End of contract" },
];

export function isArchivedEmployee(status: string | null | undefined): boolean {
  return status !== "active";
}

export function matchesWorkforceView(status: string | null | undefined, view: WorkforceView): boolean {
  return view === "archive" ? isArchivedEmployee(status) : status === "active";
}

export function offboardingReasonLabel(reason: string | null | undefined, language: "ka" | "en"): string {
  const item = OFFBOARDING_REASONS.find((entry) => entry.value === reason);
  return item ? item[language] : reason || "—";
}
