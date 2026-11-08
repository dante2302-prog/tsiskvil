import { describe, expect, it } from "vitest";
import { ticketOwner } from "./supportTicketOwnership";

describe("support ticket ownership", () => {
  it("uses the verified user ID for ownership, never the email", () => {
    expect(ticketOwner({ id: "062e87f1-0000-4000-8000-000000000001", email: "employee@example.test" })).toEqual({
      created_by: "062e87f1-0000-4000-8000-000000000001",
      created_by_email: "employee@example.test",
    });
  });
  it("does not create tickets without an authenticated user", () => {
    expect(() => ticketOwner(null)).toThrow("Authentication required");
    expect(() => ticketOwner({ id: "" })).toThrow("Authentication required");
  });
});