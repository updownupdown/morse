import { describe, expect, it } from "vitest";
import { troubleChars } from "./useQuiz";
import { charStartTimes } from "../components/Translate";

describe("troubleChars", () => {
  it("puts misses ahead of slow answers", () => {
    expect(
      troubleChars({
        A: { miss: 0, slow: 1 },
        B: { miss: 2, slow: 0 },
        C: { miss: 0, slow: 0 },
      }),
    ).toEqual(["B", "A"]);
  });
});

describe("charStartTimes", () => {
  it("starts each character at its first tone", () => {
    // E (.) then T (-): T starts after a dit and a 3-unit gap
    expect(charStartTimes(". -", 100, 1)).toEqual([0, 400]);
  });
});
