import { describe, it, expect } from "vitest";
import { mapPasswordError } from "./passwordErrors";
describe("mapPasswordError", () => {
  it("leaked", () => expect(mapPasswordError({ code: "weak_password", message: "Password is known to be pwned" })).toContain("გაჟონილ"));
  it("weak", () => expect(mapPasswordError({ code: "weak_password", message: "too short" })).toContain("სუსტია"));
  it("same", () => expect(mapPasswordError({ code: "same_password" })).toContain("განსხვავდებოდეს"));
  it("expired", () => expect(mapPasswordError({ message: "Auth session missing" })).toContain("ვადაგასულია"));
});
