import { describe, expect, it } from "vitest";
import {
  nextAutoLevel,
  recommendedStreamLevel,
  streamLevelIds,
  streamLevels,
  streamLines,
} from "./streamCopy";

const known = { attempts: 10, correct: 10, score: 1 };

describe("recommendedStreamLevel", () => {
  it("starts beginners at the bottom", () => {
    expect(recommendedStreamLevel({})).toBe(1);
  });

  it("goes up with the letters known", () => {
    const stats = Object.fromEntries(
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c) => [c, known]),
    );
    expect(recommendedStreamLevel(stats)).toBe(4);
  });
});

describe("nextAutoLevel", () => {
  it("moves up after a run of clean lines", () => {
    let state = { level: 2 as const, cleanRun: 0 } as ReturnType<
      typeof nextAutoLevel
    >;
    state = nextAutoLevel(state.level, state.cleanRun, 100);
    state = nextAutoLevel(state.level, state.cleanRun, 100);
    expect(state).toEqual({ level: 2, cleanRun: 2 });
    state = nextAutoLevel(state.level, state.cleanRun, 100);
    expect(state).toEqual({ level: 3, cleanRun: 0 });
  });

  it("moves down after a poor line, but not below 1", () => {
    expect(nextAutoLevel(3, 2, 40)).toEqual({ level: 2, cleanRun: 0 });
    expect(nextAutoLevel(1, 0, 10)).toEqual({ level: 1, cleanRun: 0 });
  });

  it("restarts the run after a so-so line", () => {
    expect(nextAutoLevel(2, 2, 80)).toEqual({ level: 2, cleanRun: 0 });
  });
});

describe("streamLines", () => {
  it("gives beginners short single words in capitals", () => {
    const lines = streamLines(1, {});
    expect(lines.length).toBeGreaterThan(0);
    lines.forEach((line) => {
      expect(line).toMatch(/^[A-Z]{2,4}$/);
    });
  });

  it("gives short sentences at Easy", () => {
    streamLines(2, {}).forEach((line) => {
      const count = line.split(" ").length;
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(4);
    });
  });

  it("mixes on-air lines in at Hard", () => {
    const lines = Array.from({ length: 20 }, () => streamLines(4, {})).flat();
    expect(lines.some((line) => /\d/.test(line))).toBe(true);
  });

  it("plays faster at each level", () => {
    const speeds = streamLevelIds.map((id) => streamLevels[id].wpm);
    expect([...speeds].sort((a, b) => a - b)).toEqual(speeds);
  });
});
