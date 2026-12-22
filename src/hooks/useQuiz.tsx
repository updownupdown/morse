import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { defaultStats, getWordSet, Sources } from "../data/DataSources";
import { useProgress } from "../context/ProgressContext";
import { charMastery, readyToUnlock, Skill } from "../progress/progress";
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

export type Phase = "standby" | "prepare" | "guess" | "stats" | "practice";

export const useQuiz = () => {
  const {
    settings,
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
  const { progress, record, completeLesson } = useProgress();
  const skill: Skill = selectedMode === Modes.Receive ? "receive" : "send";

  // The character Auto practice unlocked during this session, if any
  const [unlocked, setUnlocked] = useState<string | undefined>(undefined);

  // The round itself is one value, moved on by `applyGuess` (see
  // quiz/quizState). The ref lets guesses that arrive from timers and key
  // handlers always act on the latest state.
  const [quiz, setQuizState] = useState<QuizState | undefined>(undefined);
  const quizRef = useRef(quiz);

  // The stats when the current batch began, to judge each batch alone
  const batchStartRef = useRef(defaultStats);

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
  };
  const latestRef = useRef(latest);
  latestRef.current = latest;

  // In Receive, what's being asked can be played as soon as it comes up
  function autoPlay(state: QuizState, previous?: QuizState) {
    const { settings, selectedMode } = latestRef.current;
    if (selectedMode !== Modes.Receive || state.done) return;

    const autoPlaySetting = settings[Setting.AutoPlay];
    const word = currentWord(state);
    const char = currentChar(state);

    if (autoPlaySetting === AutoPlay.Letter && char) {
      playMorse(alphaToMorse(char));
    } else if (
      autoPlaySetting === AutoPlay.Word &&
      word &&
      state.wordIndex !== previous?.wordIndex
    ) {
      playMorse(alphaToMorse(word));
    }
  }

  // How long the sound itself takes before you could answer: the character
  // (or word) played in Receive, or keying the character in Send. Taken
  // off the response time, so only thinking time counts.
  function soundMs(state: QuizState, char: string) {
    const { settings, selectedMode } = latestRef.current;
    const length = (text: string) =>
      buildSchedule(
        alphaToMorse(text),
        settings[Setting.UnitTime],
        settings[Setting.Farnsworth],
      ).duration;

    if (selectedMode !== Modes.Receive) {
      // Keying it, then the pause that ends the character
      return (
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
    if (!previous || phase !== "guess") return;

    const next = applyGuess(previous, guess, Date.now());
    if (next === previous || !next.last) return;

    setQuiz(next);
    setStats(next.stats);

    if (!next.last.correct) return;

    // Each character is logged once: right first time, or not
    const responseMs =
      next.last.ms === undefined
        ? undefined
        : Math.max(next.last.ms - soundMs(previous, next.last.char), 0);
    record(skill, next.last.char, next.last.firstTry, responseMs);

    if (next.done) {
      const { progress, completeLesson } = latestRef.current;
      let { progress: latestProgress } = latestRef.current;

      // Auto: a new character, if the batch went well and the newest is known
      if (quizSource === Sources.Auto) {
        const batch = batchStartRef.current;
        const correct = next.stats.correct - batch.correct;
        const incorrect = next.stats.incorrect - batch.incorrect;
        const batchAccuracy = (correct / Math.max(correct + incorrect, 1)) * 100;

        if (readyToUnlock(progress, skill, batchAccuracy)) {
          const char = completeLesson(skill, batchAccuracy);
          if (char) {
            setUnlocked(char);
            latestProgress = {
              ...progress,
              lesson: { ...progress.lesson, [skill]: progress.lesson[skill] + 1 },
            };
          }
        }
      }

      // On to the next batch, without stopping
      const continued = continueQuiz(
        next,
        getWordSet(quizSource ?? Sources.Words, skill, latestProgress),
      );
      batchStartRef.current = continued.stats;
      setQuiz(continued);
      setStats(continued.stats);
      autoPlay(continued, next);
    } else {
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

    const state = startQuiz(newWordSet, Date.now());

    setUnlocked(undefined);
    batchStartRef.current = state.stats;
    setQuiz(state);
    setStats(state.stats);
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

  return {
    unlocked,
    setPhase,
    stats,
    guess,
    setQuizSource,
    word,
    letterIndex,
    setGuess: submitGuess,
  };
};
