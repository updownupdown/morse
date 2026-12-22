import { describe, expect, it } from "vitest";
import { buildSchedule } from "../morse/timing";
import { alphaToMorse } from "../data/alphaToMorse";
import { effectiveWPM, unitToWPM, wpmToUnit } from "./utils";

describe("speeds", () => {
  it("converts between unit time and WPM", () => {
    expect(unitToWPM(80)).toBe(15);
    expect(wpmToUnit(20)).toBe(60);
  });

  it("slows the overall speed as the spacing grows", () => {
    expect(effectiveWPM(80, 1)).toBeCloseTo(15);
    expect(effectiveWPM(80, 2)).toBeLessThan(15);
  });

  it("matches what is actually played", () => {
    // One more PARIS adds exactly one word's worth of time
    const unit = 80;
    for (const f of [1, 2, 3]) {
      const one = buildSchedule(alphaToMorse("PARIS"), unit, f).duration;
      const two = buildSchedule(alphaToMorse("PARIS PARIS"), unit, f).duration;
      expect(60000 / (two - one)).toBeCloseTo(effectiveWPM(unit, f), 0);
    }
  });
});
