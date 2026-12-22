// Stream copy: levels, what each one plays, and how Auto moves between
// them. Plain functions, so they can be tested without audio.
import { words } from "./words";
import { radioLine, sentences } from "./sentences";
import { shuffle } from "./DataSources";
import { CharStat, mastery, wordsFromChars } from "../progress/progress";
import { letters } from "./chars";

export type StreamLevel = 1 | 2 | 3 | 4;
export const streamLevelIds: StreamLevel[] = [1, 2, 3, 4];

export type StreamLevelSpec = {
  name: string;
  desc: string;
  // Each word plays on its own, and the next waits until it's copied
  byWord: boolean;
  // Character speed, in words per minute
  wpm: number;
  // Extra space between characters and words (Farnsworth factor)
  spacing: number;
  // A wrong character has to be tried again before moving on
  strict: boolean;
  // Blanks show how many letters are coming
  slots: boolean;
  // The on-screen keys show their codes
  keyCodes: boolean;
};

export const streamLevels: Record<StreamLevel, StreamLevelSpec> = {
  1: {
    name: "Beginner",
    desc: "Short words, one at a time, well spaced. Try each letter until it's right.",
    byWord: true,
    wpm: 13,
    spacing: 4,
    strict: true,
    slots: true,
    keyCodes: true,
  },
  2: {
    name: "Easy",
    desc: "Short sentences, played one word at a time. Mistakes are marked and you carry on.",
    byWord: true,
    wpm: 15,
    spacing: 3,
    strict: false,
    slots: true,
    keyCodes: true,
  },
  3: {
    name: "Medium",
    desc: "Whole sentences played straight through, with a little extra spacing.",
    byWord: false,
    wpm: 18,
    spacing: 2,
    strict: false,
    slots: true,
    keyCodes: false,
  },
  4: {
    name: "Hard",
    desc: "Sentences and on-air exchanges at speed, with no blanks to show what's coming.",
    byWord: false,
    wpm: 20,
    spacing: 1,
    strict: false,
    slots: false,
    keyCodes: false,
  },
};

// A starting level that suits how many letters you can already copy
export function recommendedStreamLevel(
  receive: Record<string, CharStat>,
): StreamLevel {
  const known = letters.filter((c) => mastery(receive[c]) === "known").length;
  if (known >= 24) return 4;
  if (known >= 16) return 3;
  if (known >= 8) return 2;
  return 1;
}

// Auto: up a level after a run of clean lines, down after a poor one
export const autoUpAfter = 3;
export const autoUpAccuracy = 95;
export const autoDownAccuracy = 60;

export function nextAutoLevel(
  level: StreamLevel,
  cleanRun: number,
  accuracy: number,
): { level: StreamLevel; cleanRun: number } {
  if (accuracy < autoDownAccuracy) {
    return { level: Math.max(level - 1, 1) as StreamLevel, cleanRun: 0 };
  }

  const run = accuracy >= autoUpAccuracy ? cleanRun + 1 : 0;
  if (run >= autoUpAfter && level < 4) {
    return { level: (level + 1) as StreamLevel, cleanRun: 0 };
  }
  return { level, cleanRun: run };
}

const shortWords = words.filter((w) => w.length >= 2 && w.length <= 4);
const wordCount = (line: string) => line.split(" ").length;
const shortSentences = sentences.filter((line) => wordCount(line) <= 4);

// A batch of lines to copy at a level. Beginners get words they can spell
// with the characters they've met, once there are enough of them.
export function streamLines(
  level: StreamLevel,
  receive: Record<string, CharStat>,
  random: () => number = Math.random,
): string[] {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];

  if (level === 1) {
    const met = letters.filter((c) => mastery(receive[c]) !== "new");
    const spellable = wordsFromChars(shortWords, met);
    const pool = spellable.length >= 12 ? spellable : shortWords;
    return Array.from({ length: 10 }, () => pick(pool).toUpperCase());
  }

  if (level === 2) {
    return shuffle(shortSentences).slice(0, 8);
  }

  // Medium: mostly sentences, now and then an on-air line.
  // Hard: half and half.
  const radioShare = level === 3 ? 0.2 : 0.5;
  return shuffle(sentences)
    .slice(0, 10)
    .map((line) => (random() < radioShare ? radioLine(random) : line));
}
