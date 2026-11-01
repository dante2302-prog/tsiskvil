import { describe, it, expect } from "vitest";
import { ACADEMY_MODULES, PASS_SCORE, scoreQuiz } from "./academyContent";

describe("academy", () => {
  it("has 6 modules", () => expect(ACADEMY_MODULES).toHaveLength(6));
  it("pass mark is 70%", () => {
    const q = ACADEMY_MODULES[0].quiz;
    expect(scoreQuiz(q, q.map((x) => x.answer))).toBe(100);
    expect(scoreQuiz(q, [q[0].answer, -1, -1]) >= PASS_SCORE).toBe(false);
  });
});
