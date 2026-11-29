import { describe, expect, it } from "vitest";
import { canSignAsEmployee, canSignAsEmployer } from "./contractWorkflow";

const base = {
  employee_id: "employee-1",
  employer_signer_employee_id: "director-1",
  signature_status: "awaiting_employer",
};

describe("two-sided contract signing access", () => {
  it("allows only the selected director at the employer stage", () => {
    expect(canSignAsEmployer(base, "director-1")).toBe(true);
    expect(canSignAsEmployer(base, "director-2")).toBe(false);
    expect(canSignAsEmployer(base, "employee-1")).toBe(false);
  });

  it("blocks the employee until the employer stage is complete", () => {
    expect(canSignAsEmployee(base, "employee-1")).toBe(false);
    expect(canSignAsEmployee({ ...base, signature_status: "awaiting_employee" }, "employee-1")).toBe(true);
  });

  it("blocks another employee at the employee stage", () => {
    expect(canSignAsEmployee({ ...base, signature_status: "awaiting_employee" }, "employee-2")).toBe(false);
  });

  it("blocks further signing after both sides have signed", () => {
    const signed = { ...base, signature_status: "signed" };
    expect(canSignAsEmployer(signed, "director-1")).toBe(false);
    expect(canSignAsEmployee(signed, "employee-1")).toBe(false);
  });
});
