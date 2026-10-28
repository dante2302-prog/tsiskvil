import { describe, it, expect } from "vitest";
import { isLikelyBot } from "./spamGuard";
describe("isLikelyBot", () => {
  it("flags filled honeypot", () => expect(isLikelyBot("x", 0, 10000)).toBe(true));
  it("flags submit faster than 3s", () => expect(isLikelyBot("", 0, 2999)).toBe(true));
  it("allows human after 3s", () => expect(isLikelyBot("", 0, 3000)).toBe(false));
});
