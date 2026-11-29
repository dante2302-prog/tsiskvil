import { describe, expect, it } from "vitest";
import { isArchivedEmployee, matchesWorkforceView, offboardingReasonLabel } from "./employeeArchive";

describe("employee archive rules", () => {
  it("keeps only active employees in the active view", () => {
    expect(matchesWorkforceView("active", "active")).toBe(true);
    expect(matchesWorkforceView("inactive", "active")).toBe(false);
  });

  it("places inactive and terminated employees in the archive", () => {
    expect(matchesWorkforceView("inactive", "archive")).toBe(true);
    expect(matchesWorkforceView("terminated", "archive")).toBe(true);
    expect(matchesWorkforceView("active", "archive")).toBe(false);
  });

  it("treats a missing status as archived rather than active", () => {
    expect(isArchivedEmployee(null)).toBe(true);
  });

  it("shows a readable stored dismissal reason", () => {
    expect(offboardingReasonLabel("resignation", "ka")).toBe("გადადგომა");
    expect(offboardingReasonLabel("resignation", "en")).toBe("Resignation");
  });
});
