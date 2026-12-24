import { useContext, useEffect, useRef } from "react";
import { Keyboard } from "./Keyboard";
import "./Receive.scss";
import {
  alphaToMorse,
  alphaToMorseDict,
  prosignChars,
  prosignLabels,
} from "../data/alphaToMorse";
import { useProgress } from "../context/ProgressContext";
import { lessonChars } from "../progress/progress";
import { initCode } from "../hooks/useAudio";
import { MorseContext } from "../context/MorseContext";
import clsx from "clsx";
import { SpeakerLineIcon, StopLineIcon } from "../icons/LineIcons";
import { focusKeys, receiveSources, Sources } from "../data/DataSources";
import { digits, punctuation } from "../data/chars";
import { useQuiz } from "../hooks/useQuiz";
import { Word } from "./Word";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAudioContext } from "../context/AudioContext";
import { QuizSelect, validSource } from "./Send";
import { BreakCard, SessionMeters, UnlockedNotice } from "./SessionResults";

export const Receive = () => {
  const { setPhase, phase, setQuizSource } = useContext(MorseContext);

  const { playMorse, stopMorse, isPlaying } = useAudioContext();

  const {
    setGuess,
    word,
    letterIndex,
    guess,
    unlocked,
    spedUp,
    unlockLimitReached,
    playUnit,
    callsignWpm,
    stats,
    resting,
    resume,
  } = useQuiz();
  const { progress } = useProgress();

  const [storedSource, setSource] = useLocalStorage<Sources>(
    "receiveSource",
    Sources.Auto,
  );
  const source = validSource(storedSource, receiveSources);
  const labels = source === Sources.Prosigns ? prosignLabels : undefined;

  useEffect(() => {
    setQuizSource(source);
  }, [source]);

  const isPlayingWord = () => isPlaying === "word";
  const isPlayingChar = () => isPlaying === "char";

  function playPauseWord() {
    if (word === undefined) return;

    if (isPlayingWord()) {
      stopMorse();
    } else {
      playMorse(alphaToMorse(word), { unitTime: playUnit });
    }
  }

  function playPauseLetter() {
    if (word === undefined || letterIndex === undefined) return;

    if (isPlayingChar()) {
      stopMorse();
    } else {
      playMorse(alphaToMorse(word[letterIndex]), { unitTime: playUnit });
    }
  }

  // Keyboard support. The listener is registered once, so it reads the
  // latest handlers through a ref rather than the first render's closure.
  const keyHandlersRef = useRef({
    playPauseWord,
    playPauseLetter,
    isPlayingWord,
    isPlayingChar,
  });
  keyHandlersRef.current = {
    playPauseWord,
    playPauseLetter,
    isPlayingWord,
    isPlayingChar,
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { playPauseWord, playPauseLetter, isPlayingWord, isPlayingChar } =
        keyHandlersRef.current;

      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;

      if (e.key === " " && !isPlayingChar()) {
        playPauseWord();
        e.preventDefault();
      } else if (e.code === "ArrowRight" && !isPlayingWord()) {
        playPauseLetter();
        e.preventDefault();
      } else if (
        e.key.length === 1 &&
        e.key !== " " &&
        alphaToMorseDict[e.key.toUpperCase()]
      ) {
        // Any character with a code: letters, digits and punctuation
        setGuess(e.key.toUpperCase());
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div
      className={clsx(
        "quiz quiz--receive",
        isPlayingWord() && "quiz--playing-word",
      )}
    >
      <div className="quiz__content">
        <QuizSelect
          phase={phase}
          setPhase={setPhase}
          source={source}
          sources={receiveSources}
          setSource={setSource}
          unlocked={unlocked}
          spedUp={spedUp}
          unlockLimitReached={unlockLimitReached}
        />

        {phase === "guess" && (
          <>
            <SessionMeters wpm={callsignWpm} />
            <UnlockedNotice char={unlocked} />
            {resting ? (
              <BreakCard onResume={resume} onFinish={() => setPhase("stats")} />
            ) : (
              <div className="quiz__content__word">
                <Word
                  guess={guess}
                  word={word}
                  letterIndex={letterIndex}
                  labels={labels}
                  hidden
                  unitTime={playUnit}
                />
              </div>
            )}

            <div className="quiz__content__action-buttons">
              <button
                className={clsx(
                  "btn  btn--outlined",
                  isPlayingWord() && "btn--stop",
                )}
                onClick={playPauseWord}
                disabled={isPlayingChar()}
              >
                {isPlayingWord() ? <StopLineIcon /> : <SpeakerLineIcon />}
                <span>{isPlayingWord() ? "Stop" : "Word"}</span>
              </button>

              <button
                className={clsx(
                  "btn btn--outlined",
                  isPlayingChar() && "btn--stop",
                )}
                onClick={playPauseLetter}
                disabled={isPlayingWord()}
              >
                {isPlayingChar() ? <StopLineIcon /> : <SpeakerLineIcon />}
                <span>{isPlayingChar() ? "Stop" : "Letter"}</span>
              </button>
            </div>
          </>
        )}
      </div>

      <div className="quiz__bottom">
        {["standby", "stats"].includes(phase) && (
          <button
            className="btn btn--large"
            onClick={async () => {
              await playMorse(initCode);
              setPhase("prepare");
            }}
          >
            <span>Start</span>
          </button>
        )}

        {phase === "guess" && !resting && (
          <Keyboard
            labels={labels}
            setGuess={setGuess}
            hint={
              word !== undefined && letterIndex !== undefined
                ? word[letterIndex]
                : undefined
            }
            hintId={stats?.correct}
            layout={
              source === Sources.Auto
                ? lessonChars(progress.lesson.receive)
                : source === Sources.Prosigns
                  ? prosignChars
                  : source === Sources.Focus
                    ? focusKeys(progress.lesson.receive)
                    : source === Sources.SpecialChars
                      ? punctuation
                      : source === Sources.Numbers
                        ? digits
                        : source === Sources.Abbreviations ||
                            source === Sources.Callsigns
                          ? "alnum"
                          : "letters"
            }
          />
        )}
      </div>
    </div>
  );
};
