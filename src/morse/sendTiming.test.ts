import { describe, expect, it } from "vitest";
import { TimingSample, timingFeedback } from "./sendTiming";

const samples = (dit: number, dah: number, gap: number): TimingSample[] =>
  Array.from({ length: 6 }, () => [
    { kind: "dit" as const, ms: dit },
    { kind: "dah" as const, ms: dah },
    { kind: "gap" as const, ms: gap },
  ]).flat();

describe("timingFeedback", () => {
  it("waits for enough keying", () => {
    expect(
      timingFeedback(samples(80, 240, 80).slice(0, 6), 80),
    ).toBeUndefined();
  });

  it("finds nothing to fix in even timing", () => {
    expect(timingFeedback(samples(80, 240, 80), 80)?.tips).toEqual([]);
  });

  it("spots short dahs and long gaps", () => {
    const tips = timingFeedback(samples(80, 160, 200), 80)?.tips ?? [];
    expect(tips[0]).toMatch(/Dahs a bit short/);
    expect(tips[1]).toMatch(/Gaps inside letters a bit long/);
  });

  it("notices keying well below the set speed", () => {
    const tips = timingFeedback(samples(200, 600, 200), 80)?.tips ?? [];
    expect(tips.join(" ")).toMatch(/slower than the 15 set/);
  });
});
