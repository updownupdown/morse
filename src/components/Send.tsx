import { useContext, useEffect, useRef, useState } from "react";
import { MorseKeys } from "./MorseKeys";
import {
  readFocusChars,
  sendSources,
  sourceLabel,
  Sources,
  startFocus,
} from "../data/DataSources";
import clsx from "clsx";
import { useProgress } from "../context/ProgressContext";
import {
  charMastery,
  kochOrder,
  lessonChars,
  Skill,
  unlockStatus,
} from "../progress/progress";
import { Modes, MorseContext } from "../context/MorseContext";
import { formatForCSSClass } from "../utils/utils";
import { initCode } from "../hooks/useAudio";
import { Phase, useQuiz } from "../hooks/useQuiz";
import { Word } from "./Word";
import { alphaToMorse, prosignLabels } from "../data/alphaToMorse";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { Practice } from "./Practice";
import { useAudioContext } from "../context/AudioContext";
import {
  ChevronDownIcon,
  OnAirIcon,
  ReceiveLineIcon,
  SendLineIcon,
} from "../icons/LineIcons";
import { ChoiceCards, IconTabs, SetupHeading } from "./PracticeSetup";
import {
  BreakCard,
  charLabel,
  SessionMeters,
  SessionResults,
  UnlockedNotice,
  useTimingTips,
} from "./SessionResults";
import { sendTiming } from "../morse/sendTiming";

// The saved source, if it's still one on offer (older versions had others)
export function validSource(source: Sources, sources: Sources[]) {
  return sources.includes(source) ? source : Sources.Auto;
}

export const Send = () => {
  const { setQuizSource, phase, setPhase } = useContext(MorseContext);
  const { playMorse } = useAudioContext();
  const {
    setGuess,
    word,
    letterIndex,
    guess,
    unlocked,
    unlockLimitReached,
    resting,
    resume,
  } = useQuiz();
  const timing = useTimingTips();

  const [practiceWord, setPracticeWord] = useLocalStorage("practiceWord", "");
  const practiceWordRef = useRef(practiceWord);
  practiceWordRef.current = practiceWord;

  const [storedSource, setSource] = useLocalStorage<Sources>(
    "sendSource",
    Sources.Auto,
  );
  const source = validSource(storedSource, sendSources);

  useEffect(() => {
    setQuizSource(source);
  }, [source]);

  // Timing feedback covers this session only
  useEffect(() => {
    if (phase === "prepare") sendTiming.reset();
  }, [phase]);

  function addPracticeCharacter(char: string) {
    // Don't add more than one wordbreak in a row
    if (
      char === " " &&
      practiceWordRef.current.charAt(practiceWordRef.current.length - 1) === " "
    ) {
      return;
    }

    setPracticeWord(practiceWordRef.current + char);
  }

  return (
    <div
      className={`quiz quiz--send quiz--source-${formatForCSSClass(source)}`}
    >
      <div className="quiz__content">
        <QuizSelect
          phase={phase}
          setPhase={setPhase}
          source={source}
          sources={sendSources}
          setSource={setSource}
          unlocked={unlocked}
          unlockLimitReached={unlockLimitReached}
        />

        {phase === "practice" && (
          <Practice
            practiceWord={practiceWord}
            setPracticeWord={setPracticeWord}
            addPracticeCharacter={addPracticeCharacter}
          />
        )}

        {phase === "guess" && (
          <>
            <SessionMeters />
            <UnlockedNotice char={unlocked} />
            {resting ? (
              <BreakCard onResume={resume} onFinish={() => setPhase("stats")} />
            ) : (
              <div className="quiz__content__word">
                <Word
                  guess={guess}
                  word={word}
                  letterIndex={letterIndex}
                  labels={
                    source === Sources.Prosigns ? prosignLabels : undefined
                  }
                />
              </div>
            )}
            {timing && timing.tips.length > 0 && !resting && (
              <p className="quiz__timing">{timing.tips[0]}</p>
            )}
          </>
        )}
      </div>

      <div className="quiz__bottom">
        <MorseKeys
          hint={
            phase === "guess" && word !== undefined && letterIndex !== undefined
              ? alphaToMorse(word.charAt(letterIndex).toUpperCase())
              : undefined
          }
          setGuess={
            source === Sources.Practice ? addPracticeCharacter : setGuess
          }
        />

        {["standby", "stats"].includes(phase) && (
          <button
            className="btn btn--large"
            onClick={async () => {
              await playMorse(initCode);
              setPhase(source === Sources.Practice ? "practice" : "prepare");
            }}
          >
            <span>Start</span>
          </button>
        )}
      </div>
    </div>
  );
};

const practiceTabs = [
  { id: Modes.Receive, label: "Receive", icon: <ReceiveLineIcon /> },
  { id: Modes.Send, label: "Send", icon: <SendLineIcon /> },
  { id: Modes.OnAir, label: "On Air", icon: <OnAirIcon /> },
];

// Switches between the practice modes
export const PracticeTabs = () => {
  const { selectedMode, setSelectedMode } = useContext(MorseContext);

  return (
    <IconTabs
      label="Practice mode"
      tabs={practiceTabs}
      selected={selectedMode}
      onSelect={(mode) => setSelectedMode(mode)}
    />
  );
};

// A few characters that show what each source is about
const sourceGlyphs: Record<Sources, string> = {
  [Sources.Auto]: "",
  [Sources.Words]: "cat",
  [Sources.Pangrams]: "Abc.",
  [Sources.Practice]: "·–",
  [Sources.Letters]: "ABC",
  [Sources.SpecialChars]: "?!/",
  [Sources.Numbers]: "123",
  [Sources.Abbreviations]: "73",
  [Sources.Prosigns]: "AR",
  [Sources.Focus]: "",
};

const sourceDescs: Record<Sources, string> = {
  [Sources.Auto]: "Starts with two characters and adds more as you learn them",
  [Sources.Words]: "Common English words",
  [Sources.Pangrams]: "Short sentences",
  [Sources.Practice]: "Key anything, no prompts",
  [Sources.Letters]: "A to Z, weakest first",
  [Sources.SpecialChars]: "Punctuation and signs",
  [Sources.Numbers]: "Groups of digits",
  [Sources.Abbreviations]: "Ham radio shorthand",
  [Sources.Prosigns]: "AR, AS, BT, KN and SK",
  [Sources.Focus]: "The characters you picked to work on",
};

interface QuizSelectProps {
  setPhase: (phase: Phase) => void;
  phase: Phase;
  source: Sources;
  sources: Sources[];
  setSource: (source: Sources) => void;
  // The character Auto practice just unlocked
  unlocked?: string;
  // No more new characters this session
  unlockLimitReached?: boolean;
}

export const QuizSelect = ({
  phase,
  setPhase,
  source,
  setSource,
  sources,
  unlocked,
  unlockLimitReached,
}: QuizSelectProps) => {
  const { selectedMode, stats } = useContext(MorseContext);
  const { progress } = useProgress();
  const skill: Skill = selectedMode === Modes.Receive ? "receive" : "send";
  const lessonLevel = progress.lesson[skill];
  const unlockedChars = lessonChars(lessonLevel);
  const newest = unlockedChars[unlockedChars.length - 1];
  const knownInPlay = unlockedChars.filter(
    (char) => charMastery(progress, skill, char) === "known",
  ).length;

  // Auto suits most people, so the specific drills stay tucked away
  // unless one of them is in use
  const [showDrills, setShowDrills] = useState(source !== Sources.Auto);
  const drills = sources.filter(
    (s) => s !== Sources.Auto && s !== Sources.Focus,
  );
  const focusChars = source === Sources.Focus ? readFocusChars() : [];

  // Drill the characters that gave trouble
  function practice(chars: string[]) {
    startFocus(chars, skill);
    setPhase("standby");
    setSource(Sources.Focus);
  }

  if (!["standby", "stats"].includes(phase)) return null;

  function select(s: Sources) {
    setPhase("standby");
    setSource(s);
  }

  return (
    <div className="practice-setup">
      <PracticeTabs />

      <SessionResults onPractice={practice} />

      {source === Sources.Focus && focusChars.length > 0 && (
        <ChoiceCards
          label="Focus"
          columns={1}
          selected={source}
          onSelect={() => {}}
          cards={[
            {
              id: Sources.Focus,
              title: "Focus",
              desc: `Just these: ${focusChars.map(charLabel).join(" ")}`,
              glyph: focusChars.slice(0, 3).map(charLabel).join(""),
            },
          ]}
        />
      )}

      <ChoiceCards
        label="Recommended"
        columns={1}
        selected={source}
        onSelect={select}
        cards={[
          {
            id: Sources.Auto,
            title: "Auto",
            desc: sourceDescs[Sources.Auto],
            glyph: newest,
            meter: {
              known: knownInPlay,
              total: kochOrder.length,
              reached: unlockedChars.length,
            },
          },
        ]}
      />

      {source === Sources.Auto && (
        <div className="quiz-lesson">
          {unlockLimitReached ? (
            <span className="quiz-lesson__unlocked">
              Two new characters this session. The next comes next time, once
              these have settled.
            </span>
          ) : unlocked ? (
            <span className="quiz-lesson__unlocked">
              New character this session: <b>{unlocked}</b>
            </span>
          ) : (
            <span>
              {unlockStatus(
                progress,
                skill,
                phase === "stats" ? stats?.recentAccuracy : undefined,
              )}
            </span>
          )}
          <div className="quiz-lesson__chars">
            {unlockedChars.map((char, i, all) => (
              <span
                key={char}
                className={clsx(
                  `quiz-lesson__char--${charMastery(progress, skill, char)}`,
                  i === all.length - 1 && "newest",
                )}
              >
                {char}
              </span>
            ))}
          </div>
        </div>
      )}

      <button
        className={clsx("disclosure", showDrills && "disclosure--open")}
        aria-expanded={showDrills}
        onClick={() => setShowDrills(!showDrills)}
      >
        <span>Choose a specific drill</span>
        {source !== Sources.Auto && !showDrills && (
          <small>{sourceLabel(source)}</small>
        )}
        <ChevronDownIcon />
      </button>

      {showDrills && (
        <ChoiceCards
          label="Specific drills"
          selected={source}
          onSelect={select}
          cards={drills.map((s) => ({
            id: s,
            title: sourceLabel(s),
            desc: sourceDescs[s],
            glyph: sourceGlyphs[s],
          }))}
        />
      )}
    </div>
  );
};
