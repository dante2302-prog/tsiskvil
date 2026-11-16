import { describe, it, expect } from "vitest";
import { getPasswordUpdateErrorMessage, firstUnmetRequirement } from "./passwordValidation";

describe("password update error mapping", () => {
  it("leaked password says breach", () => {
    expect(getPasswordUpdateErrorMessage({ code: "weak_password", reasons: ["pwned"] })).toContain("გაჟონვებში");
  });
  it("same password is not reported as weak", () => {
    const m = getPasswordUpdateErrorMessage({ code: "same_password", status: 422, message: "New password should be different from the old password." });
    expect(m).toContain("განსხვავდებოდეს");
  });
  it("expired session", () => {
    expect(getPasswordUpdateErrorMessage({ code: "session_expired", status: 401 })).toContain("სესია");
  });
  it("rate limit", () => {
    expect(getPasswordUpdateErrorMessage({ code: "over_request_rate_limit", status: 429 })).toContain("ბევრი მცდელობა");
  });
  it("10-char password with all classes passes; 9 fails", () => {
    expect(firstUnmetRequirement("Liziko1!!!")).toBeNull();
    expect(firstUnmetRequirement("Liziko1!!")).not.toBeNull();
  });
  it("weak length reason", () => {
    expect(getPasswordUpdateErrorMessage({ code: "weak_password", reasons: ["length"] })).toContain("მოკლეა");
  });
  it("current password required is not reported as weak", () => {
    expect(getPasswordUpdateErrorMessage({ status: 400, message: "Current password required" })).toContain("მიმდინარე პაროლს");
  });
});
