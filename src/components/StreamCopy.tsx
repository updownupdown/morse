import { useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import "./StreamCopy.scss";
import { Hints, MorseContext, Setting } from "../context/MorseContext";
import { useAudioContext } from "../context/AudioContext";
import { useProgress } from "../context/ProgressContext";
import { useLocalStorage } from "../hooks/useLocalStorage";
import {
  alphaToMorse,
  alphaToMorseDict,
  calculateMorseUnitLength,
} from "../data/alphaToMorse";
import { defaultStats, Stats } from "../data/DataSources";
import {
  nextAutoLevel,
  recommendedStreamLevel,
  StreamLevel,
  streamLevels,
  streamLines,
} from "../data/streamCopy";
import { calculateWPM, wpmToUnit } from "../utils/utils";
import { Keyboard } from "./Keyboard";
import {
  BackspaceLineIcon,
  EyeIcon,
  ReplayIcon,
  SpeakerLineIcon,
} from "../icons/LineIcons";

export type StreamChoice = StreamLevel | "auto";

type Mark = "ok" | "bad" | "shown";

type Line = {
  id: number;
  text: string;
  // One per character copied so far (spaces excluded)
  marks: Mark[];
};

// How much of a line is left to copy, and where
function position(line: Line) {
  const chars = line.text.replace(/ /g, "");
  const index = line.marks.length;
  // Which word the next character is in
  let seen = 0;
  const lineWords = line.text.split(" ");
  let wordIndex = lineWords.length - 1;
  for (let i = 0; i < lineWords.length; i++) {
    seen += lineWords[i].length;
    if (index < seen) {
      wordIndex = i;
      break;
    }
  }
  return {
    chars,
    index,
    expected: chars[index] as string | undefined,
    words: lineWords,
    wordIndex,
    // The next character starts a new word
    atWordStart:
      index === 0 ||
      lineWords.slice(0, wordIndex).reduce((sum, w) => sum + w.length, 0) ===
        index,
  };
}

// Copy what you hear, line after line, until you go back
export const StreamCopy = ({
  choice,
  conditions = false,
}: {
  choice: StreamChoice;
  // Static, fading and another station, at Hard
  conditions?: boolean;
}) => {
  const { settings, setStats, setSessionLabel } = useContext(MorseContext);
  const { playMorse, stopMorse, isPlaying } = useAudioContext();
  const { progress, record, addTime, recordMix } = useProgress();
  const lastCharAtRef = useRef(0);

  // Auto remembers where it got to
  const [autoLevel, setAutoLevel] = useLocalStorage<StreamLevel>(
    "streamAutoLevel",
    recommendedStreamLevel(progress.receive),
  );
  const [level, setLevel] = useState<StreamLevel>(
    choice === "auto" ? autoLevel : choice,
  );
  const spec = streamLevels[level];

  const [line, setLine] = useState<Line | undefined>(undefined);
  const [history, setHistory] = useState<Line[]>([]);
  const [miss, setMiss] = useState(false);
  // A line just finished, shown for a moment before the next
  const [between, setBetween] = useState(false);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const lineRef = useRef(line);
  lineRef.current = line;
  const levelRef = useRef(level);
  levelRef.current = level;
  const cleanRunRef = useRef(0);
  const queueRef = useRef<string[]>([]);
  const nextIdRef = useRef(1);
  const statsRef = useRef<Stats>(defaultStats);
  const activeMsRef = useRef(0);
  const lineStartRef = useRef<number | null>(null);
  // Indexes already logged for this line: each character counts once
  const recordedRef = useRef(new Set<number>());
  const timersRef = useRef<number[]>([]);
  const aliveRef = useRef(true);

  function later(fn: () => void, ms: number) {
    timersRef.current.push(
      window.setTimeout(() => aliveRef.current && fn(), ms),
    );
  }

  // Each level has its own speed and spacing
  function play(text: string) {
    const { spacing, wpm } = streamLevels[levelRef.current];
    return playMorse(alphaToMorse(text), {
      farnsworth: spacing,
      unitTime: wpmToUnit(wpm),
      conditions: conditions && levelRef.current === 4,
    });
  }

  function pushStats(change: Partial<Stats>) {
    const next = { ...statsRef.current, ...change };
    const total = next.correct + next.incorrect;
    next.accuracy = total === 0 ? 0 : (next.correct / total) * 100;
    next.wpm =
      activeMsRef.current > 0
        ? calculateWPM(activeMsRef.current, next.unitLength)
        : 0;
    statsRef.current = next;
    setStats(next);
  }

  function updateLine(next: Line) {
    lineRef.current = next;
    setLine(next);
  }

  // ---------- Lines ---------- //
  function nextLine() {
    if (queueRef.current.length === 0) {
      queueRef.current = streamLines(
        levelRef.current,
        progressRef.current.receive,
      );
    }
    const text = queueRef.current.shift()!;
    const fresh: Line = { id: nextIdRef.current++, text, marks: [] };

    recordedRef.current = new Set();
    lineStartRef.current = null;
    setMiss(false);
    setBetween(false);
    updateLine(fresh);
    playFrom(fresh);
  }

  // Plays the word you're on (a word at a time) or the whole line
  function playFrom(current: Line) {
    const { byWord } = streamLevels[levelRef.current];
    const { words, wordIndex } = position(current);
    play(byWord ? words[wordIndex] : current.text);
  }

  function finishLine(done: Line) {
    stopMorse();
    if (lineStartRef.current !== null) {
      activeMsRef.current += performance.now() - lineStartRef.current;
      lineStartRef.current = null;
    }

    const ok = done.marks.filter((m) => m === "ok").length;
    const accuracy = (ok / Math.max(done.marks.length, 1)) * 100;

    pushStats({
      charsDone: statsRef.current.charsDone + done.marks.length,
      unitLength:
        statsRef.current.unitLength +
        calculateMorseUnitLength(alphaToMorse(done.text)),
    });

    setHistory((prev) => [...prev, done].slice(-4));
    setBetween(true);

    // Auto moves up or down a level between lines
    if (choice === "auto") {
      const next = nextAutoLevel(
        levelRef.current,
        cleanRunRef.current,
        accuracy,
      );
      cleanRunRef.current = next.cleanRun;
      if (next.level !== levelRef.current) {
        levelRef.current = next.level;
        queueRef.current = [];
        setLevel(next.level);
        setAutoLevel(next.level);
      }
    }

    later(nextLine, 1100);
  }

  // ---------- Input ---------- //
  function onChar(char: string) {
    const current = lineRef.current;
    if (!current || between) return;

    const { expected, index, chars } = position(current);
    if (expected === undefined) return;
    if (lineStartRef.current === null) lineStartRef.current = performance.now();

    // Practice time, leaving out long pauses
    const now = performance.now();
    const since = now - lastCharAtRef.current;
    lastCharAtRef.current = now;
    if (since > 0 && since < 20000) addTime(since);

    const isCorrect = char === expected;
    if (!isCorrect) recordMix("receive", expected, char);
    const { strict, byWord } = streamLevels[levelRef.current];

    if (!recordedRef.current.has(index)) {
      recordedRef.current.add(index);
      record("receive", expected, isCorrect);
      pushStats(
        isCorrect
          ? { correct: statsRef.current.correct + 1 }
          : { incorrect: statsRef.current.incorrect + 1 },
      );
    }

    // Beginners stay on a wrong character, and hear it again
    if (strict && !isCorrect) {
      setMiss(true);
      play(expected);
      return;
    }

    setMiss(false);
    const next: Line = {
      ...current,
      marks: [...current.marks, isCorrect ? "ok" : "bad"],
    };
    updateLine(next);

    if (next.marks.length === chars.length) {
      finishLine(next);
    } else if (byWord && position(next).atWordStart) {
      // On to the next word once this one is down
      later(() => lineRef.current === next && playFrom(next), 350);
    }
  }

  // Undo the last character, to copy it again
  function back() {
    const current = lineRef.current;
    if (!current || between || current.marks.length === 0) return;
    setMiss(false);
    updateLine({ ...current, marks: current.marks.slice(0, -1) });
  }

  // Stuck: show the next character, which counts as missed
  function reveal() {
    const current = lineRef.current;
    if (!current || between) return;

    const { expected, index, chars } = position(current);
    if (expected === undefined) return;

    if (!recordedRef.current.has(index)) {
      recordedRef.current.add(index);
      record("receive", expected, false);
      pushStats({ incorrect: statsRef.current.incorrect + 1 });
    }

    setMiss(false);
    const next: Line = { ...current, marks: [...current.marks, "shown"] };
    updateLine(next);
    if (next.marks.length === chars.length) finishLine(next);
  }

  function replayWord() {
    const current = lineRef.current;
    if (!current || between) return;
    const { words, wordIndex } = position(current);
    play(words[wordIndex]);
  }

  function replayLine() {
    const current = lineRef.current;
    if (!current || between) return;
    play(current.text);
  }

  // Started fresh each time the session starts
  useEffect(() => {
    aliveRef.current = true;
    statsRef.current = defaultStats;
    setStats(defaultStats);
    later(nextLine, 400);

    return () => {
      aliveRef.current = false;
      timersRef.current.forEach((t) => clearTimeout(t));
      timersRef.current = [];
      stopMorse();
    };
  }, []);

  useEffect(() => {
    setSessionLabel([
      "Stream copy",
      choice === "auto" ? `Auto: ${spec.name}` : spec.name,
    ]);
  }, [level]);

  // A real keyboard: letters to copy, Backspace to undo, Space for the
  // word again, Enter for the whole line
  const handlersRef = useRef({ onChar, back, replayWord, replayLine });
  handlersRef.current = { onChar, back, replayWord, replayLine };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      const h = handlersRef.current;

      if (e.key === "Backspace") h.back();
      else if (e.key === " ") h.replayWord();
      else if (e.key === "Enter") h.replayLine();
      else if (e.key.length === 1 && alphaToMorseDict[e.key.toUpperCase()]) {
        h.onChar(e.key.toUpperCase());
      } else return;

      e.preventDefault();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const multiWord = (line?.text.includes(" ") ?? false) && !between;

  return (
    <div className="stream">
      <div className="stream__tape">
        {history.map((past) => (
          <LineText key={past.id} line={past} slots done />
        ))}

        <div className="stream__current">
          {line && !between && (
            <LineText
              line={line}
              slots={spec.slots}
              miss={miss}
              listening={isPlaying !== undefined}
            />
          )}
        </div>
      </div>

      <div className="stream__status" aria-live="polite">
        <span
          className={clsx(
            "stream__led",
            isPlaying !== undefined && "stream__led--on",
          )}
          aria-hidden="true"
        />
        <span>
          {between
            ? "Next line..."
            : miss
              ? "Not quite. Listen again"
              : isPlaying !== undefined
                ? "Listening"
                : spec.byWord && multiWord
                  ? "Copy the word"
                  : "Copy what you heard"}
        </span>
        <small>
          {spec.name}, {spec.wpm} WPM
        </small>
      </div>

      <div className="stream__controls">
        {multiWord && (
          <button className="stream-control" onClick={replayWord}>
            <SpeakerLineIcon />
            <span>Word</span>
          </button>
        )}
        <button className="stream-control" onClick={replayLine}>
          <ReplayIcon />
          <span>{multiWord ? "From start" : "Again"}</span>
        </button>
        <button
          className="stream-control"
          onClick={back}
          disabled={!line || line.marks.length === 0}
        >
          <BackspaceLineIcon />
          <span>Back</span>
        </button>
        <button className="stream-control" onClick={reveal}>
          <EyeIcon />
          <span>Show</span>
        </button>
      </div>

      <Keyboard
        setGuess={onChar}
        layout="plain"
        showMorse={spec.keyCodes && settings[Setting.Hints] !== Hints.Off}
      />
    </div>
  );
};

// One line of copy: what you've got, marked, and what's still to come
const LineText = ({
  line,
  slots,
  miss,
  done,
  listening,
}: {
  line: Line;
  slots: boolean;
  miss?: boolean;
  done?: boolean;
  listening?: boolean;
}) => {
  let index = 0;

  return (
    <p
      className={clsx(
        "stream-line",
        done && "stream-line--done",
        listening && "stream-line--listening",
      )}
    >
      {line.text.split(" ").map((word, w) => {
        const chars = [...word].map((char) => {
          const i = index++;
          const mark = line.marks[i];
          const isNext = !done && i === line.marks.length;

          // Copied characters show what was sent; a wrong one shows in red
          if (mark || done) {
            return (
              <span
                key={i}
                className={`stream-line__char stream-line__char--${mark ?? "bad"}`}
              >
                {char}
              </span>
            );
          }
          if (!slots && !isNext) return null;
          return (
            <span
              key={i}
              className={clsx(
                "stream-line__char stream-line__char--todo",
                isNext && "stream-line__char--next",
                isNext && miss && "stream-line__char--miss",
              )}
            >
              {"\u00a0"}
            </span>
          );
        });

        const visible = chars.some((c) => c !== null);
        return visible ? (
          <span key={w} className="stream-line__word">
            {chars}
          </span>
        ) : null;
      })}
    </p>
  );
};
