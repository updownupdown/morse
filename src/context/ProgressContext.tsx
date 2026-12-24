import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import {
  addPracticeTime,
  advanceLesson,
  defaultProgress,
  normalizeProgress,
  Progress,
  recordAttempt,
  recordMixup,
  Skill,
} from "../progress/progress";

interface ProgressContextProps {
  progress: Progress;
  // Log one attempt at a character
  // (with how long it took, in ms, when that was timed)
  record: (
    skill: Skill,
    char: string,
    correct: boolean,
    responseMs?: number,
  ) => void;
  // After a lesson round; returns the character unlocked, if any
  completeLesson: (skill: Skill, accuracy: number) => string | undefined;
  resetProgress: () => void;
  // Add practice time (ms) to today's total
  addTime: (ms: number) => void;
  // One character taken for another
  recordMix: (skill: Skill, asked: string, answered: string) => void;
}

const ProgressContext = createContext<ProgressContextProps | null>(null);

export const ProgressProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [progress, setProgress] = useLocalStorage<Progress>(
    "progressv1",
    defaultProgress,
    normalizeProgress,
  );

  const record = useCallback(
    (skill: Skill, char: string, correct: boolean, responseMs?: number) => {
      setProgress((prev) =>
        recordAttempt(prev, skill, char, correct, new Date(), responseMs),
      );
    },
    [setProgress],
  );

  const completeLesson = useCallback(
    (skill: Skill, accuracy: number) => {
      const { progress: next, unlocked } = advanceLesson(
        progress,
        skill,
        accuracy,
      );
      if (unlocked) {
        setProgress((prev) => advanceLesson(prev, skill, accuracy).progress);
      }
      return unlocked;
    },
    [progress, setProgress],
  );

  const addTime = useCallback(
    (ms: number) => {
      setProgress((prev) => addPracticeTime(prev, ms));
    },
    [setProgress],
  );

  const recordMix = useCallback(
    (skill: Skill, asked: string, answered: string) => {
      setProgress((prev) => recordMixup(prev, skill, asked, answered));
    },
    [setProgress],
  );

  const resetProgress = useCallback(() => {
    setProgress(defaultProgress);
  }, [setProgress]);

  const value = useMemo(
    () => ({
      progress,
      record,
      completeLesson,
      resetProgress,
      addTime,
      recordMix,
    }),
    [progress, record, completeLesson, resetProgress, addTime, recordMix],
  );

  return (
    <ProgressContext.Provider value={value}>
      {children}
    </ProgressContext.Provider>
  );
};

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used within ProgressProvider");
  return ctx;
}
