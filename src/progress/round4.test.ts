import { describe, expect, it } from "vitest";
import {
  advanceLesson,
  buildLesson,
  charWeight,
  daysSince,
  defaultProgress,
  kochOrder,
  maxLesson,
  nextSpeedStep,
  normalizeProgress,
  recordAttempt,
  recordMixup,
  sendStartLevel,
  topMixups,
} from "./progress";
import { echoWords } from "../data/DataSources";
import { nextCallsignWpm } from "../hooks/useQuiz";

const day = 24 * 60 * 60 * 1000;

describe("mix-ups", () => {
  it("counts a pair in both directions together", () => {
    let p = recordMixup(defaultProgress, "receive", "K", "R");
    p = recordMixup(p, "receive", "R", "K");
    p = recordMixup(p, "receive", "M", "O");
    const top = topMixups(p, "receive");
    expect(top[0].count).toBe(2);
    expect([...top[0].pair].sort()).toEqual(["K", "R"]);
    expect(top).toHaveLength(2);
  });

  it("ignores a guess that matches, and limits to given characters", () => {
    let p = recordMixup(defaultProgress, "send", "K", "K");
    expect(topMixups(p, "send")).toHaveLength(0);
    p = recordMixup(p, "send", "K", "Q");
    expect(topMixups(p, "send", ["K", "M"])).toHaveLength(0);
  });

  it("puts both characters of a pair into an Auto lesson", () => {
    const groups = buildLesson(10, {}, [], 6, Math.random, ["K", "R"]);
    const last = groups[groups.length - 1];
    expect(last).toContain("K");
    expect(last).toContain("R");
  });

  it("survives old stored progress", () => {
    const p = normalizeProgress({ lesson: { send: 2, receive: 2 } });
    expect(p.mixups).toEqual({ send: {}, receive: {} });
    expect(p.history).toEqual({});
  });
});

describe("review across days", () => {
  it("weights a known character up once it hasn't been seen for days", () => {
    const now = new Date(2026, 11, 24).getTime();
    const stat = { attempts: 20, correct: 20, score: 1, last: now };
    const fresh = charWeight(stat, now);
    const stale = charWeight({ ...stat, last: now - 8 * day }, now);
    expect(daysSince({ ...stat, last: now - 8 * day }, now)).toBe(8);
    expect(stale).toBeGreaterThan(fresh);
  });
});

describe("history", () => {
  it("logs answers per day", () => {
    const date = new Date(2026, 11, 24, 10);
    let p = recordAttempt(defaultProgress, "receive", "K", true, date, 800);
    p = recordAttempt(p, "receive", "M", false, date);
    const today = Object.values(p.history)[0];
    expect(today).toMatchObject({ answers: 2, correct: 1, timeCount: 1 });
    expect(p.receive.K.last).toBe(date.getTime());
  });
});

describe("Send starts near Receive", () => {
  it("starts a few lessons behind", () => {
    expect(sendStartLevel(2)).toBe(2);
    expect(sendStartLevel(12)).toBe(9);
    const p = normalizeProgress({ lesson: { send: 2, receive: 12 } });
    expect(p.lesson.send).toBe(9);
  });

  it("keeps up as Receive unlocks", () => {
    const p = { ...defaultProgress, lesson: { send: 2, receive: 5 } };
    const { progress } = advanceLesson(p, "receive", 95);
    expect(progress.lesson).toEqual({ receive: 6, send: 3 });
  });
});

describe("speed ladder", () => {
  it("narrows spacing first, then speeds up 1 WPM", () => {
    expect(nextSpeedStep(80, 3)).toMatchObject({ farnsworth: 2 });
    expect(nextSpeedStep(80, 2)?.label).toBe("Standard spacing");
    const step = nextSpeedStep(80, 1);
    expect(step?.farnsworth).toBe(1);
    expect(step!.unitTime).toBeLessThan(80);
    expect(step!.label).toBe("16 WPM");
  });

  it("stops at the top speed", () => {
    expect(nextSpeedStep(30, 1)).toBeUndefined();
  });
});

describe("callsigns and echo", () => {
  it("speeds up after clean callsigns, within limits", () => {
    expect(nextCallsignWpm(20, true)).toBe(21);
    expect(nextCallsignWpm(20, false)).toBe(19);
    expect(nextCallsignWpm(50, true)).toBe(50);
    expect(nextCallsignWpm(8, false)).toBe(8);
  });

  it("echoes only characters already learned", () => {
    const p = { ...defaultProgress, lesson: { send: 2, receive: 4 } };
    const allowed = new Set(kochOrder.slice(0, 4));
    for (const w of echoWords(p, 20)) {
      expect(w.split("").every((c) => allowed.has(c))).toBe(true);
    }
    const all = { ...defaultProgress, lesson: { send: maxLesson, receive: 2 } };
    expect(echoWords(all, 5)).toHaveLength(5);
  });
});
