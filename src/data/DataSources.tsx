import { words } from "./words";
import { digits, punctuation, letters } from "./chars";
import { callsign, sentences } from "./sentences";
import { prosignChars } from "./alphaToMorse";
import { abbreviations } from "./abbreviations";
import {
  buildLesson,
  lessonChars,
  topMixups,
  kochOrder,
  pickWeighted,
  Progress,
  Skill,
  weightedOrder,
} from "../progress/progress";

export enum Sources {
  Auto = "Auto",
  Words = "Words",
  Pangrams = "Pangrams",
  Practice = "Free key",
  Letters = "Letters",
  SpecialChars = "Special Characters",
  Numbers = "Numbers",
  Abbreviations = "Abbreviations",
  Prosigns = "Prosigns",
  Callsigns = "Callsigns",
  // Send: hear it, then key it back
  Echo = "Echo",
  // The characters picked out to work on (see focusChars)
  Focus = "Focus",
}

// Auto comes first and suits most people; the rest are specific drills.
// Send and Receive offer the same drills, so they read the same.
export const drillSources = [
  Sources.Letters,
  Sources.Numbers,
  Sources.SpecialChars,
  Sources.Prosigns,
  Sources.Callsigns,
  Sources.Words,
  Sources.Pangrams,
  Sources.Abbreviations,
];
export const sendSources = [
  Sources.Auto,
  Sources.Echo,
  ...drillSources,
  Sources.Practice,
  Sources.Focus,
];
export const receiveSources = [Sources.Auto, ...drillSources, Sources.Focus];

// ========== Focus ========== //
// The characters picked to work on, e.g. the ones missed in a session.
// Kept in storage so any screen can set them before opening practice.
const focusKey = "focusChars";

export function readFocusChars(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(focusKey) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((c) => typeof c === "string" && c.length === 1)
      : [];
  } catch {
    return [];
  }
}

// The lesson characters that go with the focus ones, to tell them apart
export function focusCompanions(focus: string[], lesson: number) {
  return kochOrder.slice(0, lesson).filter((c) => !focus.includes(c));
}

// Everything a Focus round can ask, for Receive's keyboard
export function focusKeys(lesson: number) {
  const focus = readFocusChars();
  return [...focus, ...focusCompanions(focus, lesson)];
}

// Sets the focus characters, and makes Focus the source for a skill
export function startFocus(chars: string[], skill: Skill) {
  try {
    localStorage.setItem(focusKey, JSON.stringify(chars.slice(0, 12)));
    localStorage.setItem(
      skill === "receive" ? "receiveSource" : "sendSource",
      JSON.stringify(Sources.Focus),
    );
  } catch {
    // Storage unavailable: nothing to carry over
  }
}

// What each is called on screen (the enum values are what's stored)
export const sourceLabels: Partial<Record<Sources, string>> = {
  [Sources.SpecialChars]: "Symbols",
  [Sources.Pangrams]: "Sentences",
};

export const sourceLabel = (source: Sources) => sourceLabels[source] ?? source;

// How much each batch holds. Practice is continuous: a new batch follows
// as soon as one is finished, until you go back.
export const batchQty: Record<Sources, number> = {
  [Sources.Auto]: 6,
  [Sources.Words]: 5,
  [Sources.Pangrams]: 1,
  [Sources.Practice]: 1,
  [Sources.Letters]: 10,
  [Sources.SpecialChars]: 10,
  [Sources.Numbers]: 3,
  [Sources.Abbreviations]: 5,
  [Sources.Prosigns]: 8,
  [Sources.Callsigns]: 5,
  [Sources.Echo]: 5,
  [Sources.Focus]: 6,
};

// The characters each source draws on, for its "known" count
export function sourceChars(source: Sources): string[] {
  switch (source) {
    case Sources.Auto:
      return kochOrder;
    case Sources.Words:
    case Sources.Pangrams:
    case Sources.Letters:
      return letters;
    case Sources.SpecialChars:
      return punctuation;
    case Sources.Numbers:
      return digits;
    case Sources.Abbreviations:
    case Sources.Callsigns:
      return [...letters, ...digits];
    case Sources.Echo:
      return kochOrder;
    case Sources.Prosigns:
      return prosignChars;
    case Sources.Focus:
      return readFocusChars();
    default:
      return [];
  }
}

export type Stats = {
  correct: number;
  incorrect: number;
  unitLength: number;
  accuracy: number;
  wpm: number;
  charsTotal: number;
  charsDone: number;
  // Accuracy over the last 50 characters, where it's tracked
  recentAccuracy?: number;
  // Average time to a right answer, after the sound (Send and Receive)
  avgResponseMs?: number;
  // Characters missed or slow this session, the worst first
  trouble?: string[];
};

export const defaultStats: Stats = {
  correct: 0,
  incorrect: 0,
  unitLength: 0,
  accuracy: 0,
  wpm: 0,
  charsTotal: 0,
  charsDone: 0,
};

// Returns a shuffled copy (the shared lists are left untouched)
export function shuffle<T>(source: T[]) {
  const array = [...source];
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function chunk(chars: string[], size: number) {
  const chunks: string[] = [];
  for (let i = 0; i < chars.length; i += size) {
    chunks.push(chars.slice(i, i + size).join(""));
  }
  return chunks;
}

// Echo: short words made only of characters you've learned (by ear or by
// key), or short groups of them early on when few words fit
export function echoWords(progress: Progress, qty: number): string[] {
  const level = Math.max(progress.lesson.send, progress.lesson.receive);
  const known = new Set(lessonChars(level));
  const fits = words
    .map((w) => w.toUpperCase())
    .filter((w) => w.length <= 5 && w.split("").every((c) => known.has(c)));
  if (fits.length >= 10) return shuffle(fits).slice(0, qty);

  const chars = [...known];
  return Array.from({ length: qty }, () =>
    Array.from(
      { length: 1 + Math.floor(Math.random() * 3) },
      () => chars[Math.floor(Math.random() * chars.length)],
    ).join(""),
  );
}

// Builds the set of words (or groups of characters) for a round.
// Character drills lean towards the ones you find hardest.
export function getWordSet(
  source: Sources,
  skill: Skill,
  progress: Progress,
): string[] {
  const stats = progress[skill];
  const qty = batchQty[source];

  switch (source) {
    case Sources.Auto: {
      const level = progress.lesson[skill];
      // A pair you've mixed up a few times gets a group of its own
      const mixup = topMixups(progress, skill, lessonChars(level)).find(
        (m) => m.count >= 2,
      );
      return buildLesson(level, stats, words, qty, Math.random, mixup?.pair);
    }
    case Sources.Words:
      return shuffle(words).slice(0, qty);
    case Sources.Pangrams:
      return shuffle(sentences).slice(0, qty);
    case Sources.Abbreviations:
      return shuffle(abbreviations.map((a) => a.code)).slice(0, qty);
    case Sources.Numbers:
      return Array.from({ length: qty }, () =>
        Array.from({ length: 5 }, () => pickWeighted(digits, stats)).join(""),
      );
    case Sources.Letters:
      return chunk(weightedOrder(letters, stats).slice(0, qty), 5);
    case Sources.SpecialChars:
      return chunk(weightedOrder(punctuation, stats).slice(0, qty), 5);
    case Sources.Prosigns:
      // One at a time: each is a single code
      return Array.from({ length: qty }, () =>
        pickWeighted(prosignChars, stats),
      );
    case Sources.Callsigns:
      return Array.from({ length: qty }, () => callsign());
    case Sources.Echo:
      return echoWords(progress, qty);
    case Sources.Focus: {
      const focus = readFocusChars();
      if (focus.length === 0) return [];
      // Mostly the focus characters, with others from the lessons mixed in
      // so there's something to tell them apart from
      const others = focusCompanions(focus, progress.lesson[skill]);
      return Array.from({ length: qty }, () =>
        Array.from({ length: 5 }, () =>
          others.length > 0 && Math.random() < 0.3
            ? others[Math.floor(Math.random() * others.length)]
            : pickWeighted(focus, stats),
        ).join(""),
      );
    }
    default:
      return [];
  }
}
