import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { getWordSet, Sources, Stats } from "../data/DataSources";
import { useProgress } from "../context/ProgressContext";
import {
  charMastery,
  lessonPassAccuracy,
  maxLesson,
  nextSpeedStep,
  readyToUnlock,
  recentWindow,
  recentMinimum,
  recordAttempt,
  rollingAccuracy,
  Skill,
  slowResponseMs,
} from "../progress/progress";
import {
  AutoPlay,
  Hints,
  Modes,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { alphaToMorse } from "../data/alphaToMorse";
import {
  applyGuess,
  continueQuiz,
  currentChar,
  currentWord,
  QuizState,
  startQuiz,
} from "../quiz/quizState";
import { buildSchedule } from "../morse/timing";
import "./useQuiz.scss";
import { useAudioContext } from "../context/AudioContext";
import { useLocalStorage } from "./useLocalStorage";
import { unitToWPM, wpmToUnit } from "../utils/utils";

export type Phase = "standby" | "prepare" | "guess" | "stats" | "practice";

// New characters per session, at most: each needs time to settle
export const maxUnlocksPerSession = 2;

// Callsigns in Receive get faster as you copy them: 1 WPM up for each one
// right first time, 1 down after a miss
export const callsignWpmRange = { min: 8, max: 50 };
export function nextCallsignWpm(wpm: number, clean: boolean) {
  const next = Math.round(wpm) + (clean ? 1 : -1);
  return Math.min(Math.max(next, callsignWpmRange.min), callsignWpmRange.max);
}
// Practice time after which a break is suggested
export const breakAfterMs = 10 * 60 * 1000;
// A pause longer than this between answers isn't counted as practice
const idleMs = 20000;

type Trouble = { miss: number; slow: number };

// The characters that gave trouble this session, the worst first
export function troubleChars(trouble: Record<string, Trouble>) {
  return Object.entries(trouble)
    .filter(([, t]) => t.miss + t.slow > 0)
    .sort(([, a], [, b]) => b.miss * 2 + b.slow - (a.miss * 2 + a.slow))
    .map(([char]) => char);
}

export const useQuiz = () => {
  const {
    settings,
    setSettings,
    selectedMode,
    quizSource,
    setQuizSource,
    stats,
    setStats,
    phase,
    setPhase,
    setAutoHints,
  } = useContext(MorseContext);
  const { playMorse, stopMorse, audioInitialized } = useAudioContext();
  const { progress, record, completeLesson, addTime, recordMix } =
    useProgress();
  const skill: Skill = selectedMode === Modes.Receive ? "receive" : "send";

  // The callsign trainer's own speed (0 until it has one: your usual speed)
  const [callsignWpm, setCallsignWpm] = useLocalStorage("callsignWpm", 0);
  const isCallsigns =
    selectedMode === Modes.Receive && quizSource === Sources.Callsigns;
  const currentCallsignWpm =
    callsignWpm || Math.round(unitToWPM(settings[Setting.UnitTime]));
  // The unit time things are played at, for the source in use
  const playUnit = isCallsigns
    ? wpmToUnit(currentCallsignWpm)
    : settings[Setting.UnitTime];
  // Whether the word being asked has had a miss yet
  const wordMissRef = useRef(false);

  // The character Auto practice unlocked during this session, if any
  const [unlocked, setUnlocked] = useState<string | undefined>(undefined);
  // ...or, with every character unlocked, the speed step it took
  const [spedUp, setSpedUp] = useState<string | undefined>(undefined);

  // The round itself is one value, moved on by `applyGuess` (see
  // quiz/quizState). The ref lets guesses that arrive from timers and key
  // handlers always act on the latest state.
  const [quiz, setQuizState] = useState<QuizState | undefined>(undefined);
  const quizRef = useRef(quiz);

  // This session so far: each answer right or wrong (for rolling
  // accuracy), the characters that gave trouble, response times, how many
  // characters were unlocked, and practice time since the last break
  const resultsRef = useRef<boolean[]>([]);
  const troubleRef = useRef<Record<string, Trouble>>({});
  const responseRef = useRef({ total: 0, count: 0 });
  const unlocksRef = useRef(0);
  const [unlockCount, setUnlockCount] = useState(0);
  const sinceBreakRef = useRef(0);
  const lastAnswerAtRef = useRef(0);

  // A break is suggested after a while; answers wait until it's over
  const [resting, setResting] = useState(false);
  const restingRef = useRef(resting);
  restingRef.current = resting;

  function resetSession(now: number) {
    resultsRef.current = [];
    troubleRef.current = {};
    responseRef.current = { total: 0, count: 0 };
    unlocksRef.current = 0;
    setUnlockCount(0);
    sinceBreakRef.current = 0;
    lastAnswerAtRef.current = now;
    setResting(false);
  }

  // The quiz's own stats, with this session's extras
  function withExtras(base: Stats): Stats {
    const { total, count } = responseRef.current;
    return {
      ...base,
      recentAccuracy:
        resultsRef.current.length > 0
          ? rollingAccuracy(resultsRef.current)
          : undefined,
      avgResponseMs: count > 0 ? total / count : undefined,
      trouble: troubleChars(troubleRef.current),
    };
  }

  const setQuiz = (next: QuizState | undefined) => {
    quizRef.current = next;
    setQuizState(next);
  };

  // Everything a guess needs, as it stands on the latest render
  const latest = {
    settings,
    selectedMode,
    quizSource,
    skill,
    phase,
    progress,
    completeLesson,
    setSettings,
    playUnit,
    isCallsigns,
    currentCallsignWpm,
  };
  const latestRef = useRef(latest);
  latestRef.current = latest;

  // In Receive, what's being asked can be played as soon as it comes up.
  // Echo (in Send) always plays each word once, to be keyed back.
  function autoPlay(state: QuizState, previous?: QuizState) {
    const { settings, selectedMode, quizSource, playUnit } = latestRef.current;
    if (state.done) return;
    const word = currentWord(state);
    const newWord = state.wordIndex !== previous?.wordIndex;
    const options = { unitTime: playUnit };

    if (selectedMode === Modes.Send) {
      if (quizSource === Sources.Echo && word && newWord) {
        playMorse(alphaToMorse(word), options);
      }
      return;
    }
    if (selectedMode !== Modes.Receive) return;

    const autoPlaySetting = settings[Setting.AutoPlay];
    const char = currentChar(state);

    if (autoPlaySetting === AutoPlay.Letter && char) {
      playMorse(alphaToMorse(char), options);
    } else if (autoPlaySetting === AutoPlay.Word && word && newWord) {
      playMorse(alphaToMorse(word), options);
    }
  }

  // How long the sound itself takes before you could answer: the character
  // (or word) played in Receive, or keying the character in Send. Taken
  // off the response time, so only thinking time counts.
  function soundMs(state: QuizState, char: string) {
    const { settings, selectedMode, quizSource, playUnit } = latestRef.current;
    const length = (text: string) =>
      buildSchedule(alphaToMorse(text), playUnit, settings[Setting.Farnsworth])
        .duration;

    if (selectedMode !== Modes.Receive) {
      // Keying it, then the pause that ends the character (and in Echo,
      // hearing the word first)
      const heard =
        quizSource === Sources.Echo && state.letterIndex === 0
          ? length(currentWord(state) ?? char)
          : 0;
      return (
        heard +
        length(char) * 2 +
        settings[Setting.UnitTime] * 3 * settings[Setting.Farnsworth]
      );
    }

    const autoPlaySetting = settings[Setting.AutoPlay];
    if (autoPlaySetting === AutoPlay.Letter) return length(char);
    if (autoPlaySetting === AutoPlay.Word && state.letterIndex === 0) {
      return length(currentWord(state) ?? char);
    }
    return 0;
  }

  const submitGuess = useCallback((guess: string) => {
    const previous = quizRef.current;
    const { skill, quizSource, phase } = latestRef.current;
    if (!previous || phase !== "guess" || restingRef.current) return;

    const now = Date.now();
    const next = applyGuess(previous, guess, now);
    if (next === previous || !next.last) return;

    // Practice time, leaving out long pauses
    const sinceLast = now - lastAnswerAtRef.current;
    lastAnswerAtRef.current = now;
    if (sinceLast > 0 && sinceLast < idleMs) {
      addTime(sinceLast);
      sinceBreakRef.current += sinceLast;
    }

    resultsRef.current = [...resultsRef.current, next.last.correct].slice(-200);
    const char = next.last.char;
    const trouble = (troubleRef.current[char] ??= { miss: 0, slow: 0 });

    setQuiz(next);

    if (!next.last.correct) {
      wordMissRef.current = true;
      // Counted once per character asked, however many tries it takes
      if (!previous.missed) trouble.miss += 1;
      recordMix(skill, char, next.last.guess);
      setStats(withExtras(next.stats));
      return;
    }

    // Each character is logged once: right first time, or not
    const responseMs =
      next.last.ms === undefined
        ? undefined
        : Math.max(next.last.ms - soundMs(previous, char), 0);
    record(skill, char, next.last.firstTry, responseMs);

    // A whole callsign copied: faster after a clean one, slower after a miss
    if (next.done || next.wordIndex !== previous.wordIndex) {
      const { isCallsigns, currentCallsignWpm } = latestRef.current;
      if (isCallsigns) {
        const wpm = nextCallsignWpm(currentCallsignWpm, !wordMissRef.current);
        setCallsignWpm(wpm);
        latestRef.current.playUnit = wpmToUnit(wpm);
        latestRef.current.currentCallsignWpm = wpm;
      }
      wordMissRef.current = false;
    }

    if (next.last.firstTry && responseMs !== undefined && responseMs < idleMs) {
      responseRef.current.total += responseMs;
      responseRef.current.count += 1;
      if (responseMs > slowResponseMs) trouble.slow += 1;
    }

    if (next.done) {
      const { completeLesson } = latestRef.current;
      // This answer is in, though the stored progress hasn't caught up yet
      const progress = recordAttempt(
        latestRef.current.progress,
        skill,
        char,
        next.last.firstTry,
        new Date(),
        responseMs,
      );
      let latestProgress = progress;

      // Auto: a new character once the newest is solid and the last 50
      // answers are accurate; at most two a session
      const recent = resultsRef.current;
      if (
        quizSource === Sources.Auto &&
        recent.length >= recentMinimum &&
        unlocksRef.current < maxUnlocksPerSession
      ) {
        const recentAccuracy = rollingAccuracy(recent);

        if (readyToUnlock(progress, skill, recentAccuracy)) {
          const unlockedChar = completeLesson(skill, recentAccuracy);
          if (unlockedChar) {
            unlocksRef.current += 1;
            setUnlockCount(unlocksRef.current);
            // Judge the next one on answers that include it
            resultsRef.current = [];
            setUnlocked(unlockedChar);
            latestProgress = {
              ...progress,
              lesson: {
                ...progress.lesson,
                [skill]: progress.lesson[skill] + 1,
              },
            };
          }
        }
      }

      // Every character unlocked: one step faster a session, after a full
      // window of accurate answers
      if (
        quizSource === Sources.Auto &&
        progress.lesson[skill] >= maxLesson &&
        recent.length >= recentWindow &&
        unlocksRef.current < 1 &&
        rollingAccuracy(recent) >= lessonPassAccuracy
      ) {
        const { settings, setSettings } = latestRef.current;
        const step = nextSpeedStep(
          settings[Setting.UnitTime],
          settings[Setting.Farnsworth],
        );
        if (step) {
          unlocksRef.current = maxUnlocksPerSession;
          setUnlockCount(unlocksRef.current);
          resultsRef.current = [];
          setSettings({
            ...settings,
            [Setting.UnitTime]: step.unitTime,
            [Setting.Farnsworth]: step.farnsworth,
          });
          setSpedUp(step.label);
        }
      }

      // On to the next batch, without stopping
      const continued = continueQuiz(
        next,
        getWordSet(quizSource ?? Sources.Words, skill, latestProgress),
      );
      setQuiz(continued);
      setStats(withExtras(continued.stats));

      // A natural break, between batches
      if (sinceBreakRef.current >= breakAfterMs) {
        setResting(true);
        return;
      }
      autoPlay(continued, next);
    } else {
      setStats(withExtras(next.stats));
      autoPlay(next, previous);
    }
  }, []);

  // Source change
  useEffect(() => {
    setPhase("standby");
  }, [quizSource]);

  // Set up new set
  useEffect(() => {
    stopMorse();

    if (phase !== "prepare" || quizSource === undefined || !audioInitialized) {
      return;
    }

    const newWordSet = getWordSet(quizSource, skill, progress);
    if (newWordSet.length === 0) return;

    const now = Date.now();
    const state = startQuiz(newWordSet, now);

    setUnlocked(undefined);
    setSpedUp(undefined);
    wordMissRef.current = false;
    resetSession(now);
    setQuiz(state);
    setStats(withExtras(state.stats));
    setPhase("guess");
    autoPlay(state);
  }, [phase, audioInitialized]);

  const inRound = phase === "guess" && quiz !== undefined;
  const word = quiz ? currentWord(quiz) : undefined;
  const letterIndex = quiz?.letterIndex;

  // Hints on Auto follow how well the current character is known
  const char = inRound ? currentChar(quiz) : undefined;
  const currentMastery = char ? charMastery(progress, skill, char) : undefined;

  useEffect(() => {
    setAutoHints(
      currentMastery === "known"
        ? Hints.Off
        : currentMastery === "learning"
          ? Hints.Delayed
          : Hints.On,
    );
  }, [currentMastery]);

  // The last guess, while it stands as a wrong answer
  const guess = quiz?.last && !quiz.last.correct ? quiz.last.guess : undefined;

  // After a break: carry on where it stopped
  function resume() {
    const state = quizRef.current;
    sinceBreakRef.current = 0;
    lastAnswerAtRef.current = Date.now();
    if (state) setQuiz({ ...state, askedAt: Date.now() });
    setResting(false);
    if (state) autoPlay(state);
  }

  return {
    unlocked,
    spedUp,
    playUnit,
    callsignWpm: isCallsigns ? currentCallsignWpm : undefined,
    unlockLimitReached: unlockCount >= maxUnlocksPerSession && !spedUp,
    resting,
    resume,
    setPhase,
    stats,
    guess,
    setQuizSource,
    word,
    letterIndex,
    setGuess: submitGuess,
  };
};
