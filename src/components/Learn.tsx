import { useContext, useRef, useState } from "react";
import { Modes, MorseContext } from "../context/MorseContext";
import { startFocus } from "../data/DataSources";
import { HistoryChart } from "./HistoryChart";
import { charLabel } from "./SessionResults";
import clsx from "clsx";
import "./Learn.scss";
import { alphaToMorse } from "../data/alphaToMorse";
import { Tabs } from "./Tabs";
import { Help } from "./Help";
import { useAudioContext } from "../context/AudioContext";
import { IProsign, prosigns } from "../data/prosigns";
import { MorseChar } from "./MorseChar";
import { useProgress } from "../context/ProgressContext";
import {
  CharStat,
  charsForView,
  daysSince,
  topMixups,
  kochOrder,
  ProgressView,
  Skill,
} from "../progress/progress";
import { digits, letters, punctuation } from "../data/chars";
import { OptionRow } from "./PracticeSetup";
import { useLocalStorage } from "../hooks/useLocalStorage";

enum Sections {
  Codes = "Codes",
  Progress = "Progress",
  Guide = "Guide",
}

// Plays one code at a time; tapping another cuts the first short
function usePlayer() {
  const { playMorse } = useAudioContext();
  const [playing, setPlaying] = useState<string | undefined>(undefined);
  const tokenRef = useRef(0);

  async function play(id: string, morse: string) {
    const token = ++tokenRef.current;
    setPlaying(id);
    await playMorse(morse);
    if (token === tokenRef.current) setPlaying(undefined);
  }

  return { playing, play };
}

type Player = ReturnType<typeof usePlayer>;

export const Learn = () => {
  const [section, setSection] = useLocalStorage<Sections>(
    "learnSection",
    Sections.Codes,
  );
  const player = usePlayer();
  const current = Object.values(Sections).includes(section)
    ? section
    : Sections.Codes;

  return (
    <div className="learn">
      <div className="learn__menu">
        <Tabs
          label="Learn sections"
          tabs={Object.values(Sections).map((s) => ({ id: s, label: s }))}
          selected={current}
          onSelect={setSection}
        />
      </div>

      <div className="learn__content">
        {current === Sections.Codes && <Codes player={player} />}
        {current === Sections.Progress && <ProgressList player={player} />}
        {current === Sections.Guide && <Help />}
      </div>
    </div>
  );
};

// ========== Codes ========== //
const codeGroups = [
  { title: "Letters", chars: letters },
  { title: "Numbers", chars: digits },
  { title: "Punctuation", chars: punctuation },
];

const Codes = ({ player }: { player: Player }) => (
  <>
    <p className="learn__hint">Tap any code to hear it</p>

    {codeGroups.map((group) => (
      <section key={group.title} className="learn-group">
        <h2>{group.title}</h2>
        <div className="learn-grid">
          {group.chars.map((char) => (
            <button
              key={char}
              className={clsx(
                "symbol",
                player.playing === char && "symbol--playing",
              )}
              aria-label={`${char}: ${alphaToMorse(char)}`}
              onClick={() => player.play(char, alphaToMorse(char))}
            >
              <span className="symbol__text">{char}</span>
              <MorseChar morse={alphaToMorse(char)} size="md" />
            </button>
          ))}
        </div>
      </section>
    ))}

    <section className="learn-group">
      <h2>Prosigns</h2>
      <p className="learn__hint">
        Procedural signals. A bar means the letters run together as one code.
      </p>
      <div className="prosigns">
        {prosigns.map((sign) => (
          <Prosign
            key={sign.prosign}
            sign={sign}
            playing={player.playing === sign.prosign}
            onPlay={() => player.play(sign.prosign, sign.code)}
          />
        ))}
      </div>
    </section>
  </>
);

// "<AR>" draws as AR with a bar over it
const ProsignName = ({ sign }: { sign: string }) => (
  <span className="prosign__name">
    {sign.split(/(<[^>]+>)/).map((part, i) =>
      part.startsWith("<") ? (
        <span key={i} className="linked">
          {part.slice(1, -1)}
        </span>
      ) : (
        <span key={i}>{part}</span>
      ),
    )}
  </span>
);

const Prosign = ({
  sign,
  playing,
  onPlay,
}: {
  sign: IProsign;
  playing: boolean;
  onPlay: () => void;
}) => (
  <button
    className={clsx("prosign", playing && "prosign--playing")}
    onClick={onPlay}
  >
    <span className="prosign__top">
      <ProsignName sign={sign.prosign} />
      <span className="prosign__voice">{sign.voice}</span>
    </span>
    <MorseChar morse={sign.code} size="md" />
    <span className="prosign__details">{sign.details}</span>
  </button>
);

// ========== Progress ========== //
enum Views {
  Missed = "Most missed",
  Mixups = "Mix-ups",
  Learning = "Learning",
  Known = "Known",
  New = "Not yet",
}

const skillNames: Record<string, Skill> = {
  Sending: "send",
  Receiving: "receive",
};

// The 40 characters of the lessons, in the order they're taught, then any
// other character you've practised (e.g. in the Symbols drill)
function progressChars(stats: Record<string, CharStat>) {
  const extra = [...letters, ...digits, ...punctuation].filter(
    (char) => !kochOrder.includes(char) && stats[char]?.attempts,
  );
  return [...kochOrder, ...extra];
}

const viewKeys: Record<Views, ProgressView> = {
  [Views.Missed]: "missed",
  [Views.Mixups]: "missed",
  [Views.Learning]: "learning",
  [Views.Known]: "known",
  [Views.New]: "new",
};

const misses = (stat: CharStat) => stat.attempts - stat.correct;

const emptyMessages: Record<Views, string> = {
  [Views.Missed]: "No mistakes yet. Characters you get wrong will show here.",
  [Views.Mixups]:
    "No mix-ups yet. Characters you take for one another will show here, in pairs.",
  [Views.Learning]: "Characters you've started on will show here.",
  [Views.Known]:
    "A character counts as known once you get it right, and quickly, most of the time over at least eight tries.",
  [Views.New]: "You've tried every character.",
};

const ProgressList = ({ player }: { player: Player }) => {
  const { progress } = useProgress();
  const { setSelectedMode } = useContext(MorseContext);
  const [skillName, setSkillName] = useLocalStorage(
    "learnProgressSkill",
    "Receiving",
  );
  const [view, setView] = useLocalStorage<Views>(
    "learnProgressView",
    Views.Missed,
  );
  const skill = skillNames[skillName] ?? "receive";
  const currentView = Object.values(Views).includes(view) ? view : Views.Missed;
  const stats = progress[skill];
  const allChars = progressChars(stats);

  const mixups = topMixups(progress, skill);
  const counts = Object.values(Views).map(
    (v) =>
      [
        v,
        v === Views.Mixups
          ? mixups.length
          : charsForView(viewKeys[v], stats, allChars).length,
      ] as const,
  );
  const chars =
    currentView === Views.Mixups
      ? []
      : charsForView(viewKeys[currentView], stats, allChars);

  function practice(focus: string[]) {
    startFocus(focus, skill);
    setSelectedMode(skill === "receive" ? Modes.Receive : Modes.Send);
  }

  return (
    <div className="learn-progress">
      <OptionRow
        label="Skill"
        options={Object.keys(skillNames)}
        selected={skillName}
        onSelect={setSkillName}
      />

      <div className="learn-filters" role="radiogroup" aria-label="Show">
        {counts.map(([v, count]) => (
          <button
            key={v}
            role="radio"
            aria-checked={v === currentView}
            className={clsx(
              "learn-filter",
              v === currentView && "learn-filter--selected",
            )}
            onClick={() => setView(v)}
          >
            <b>{count}</b>
            <span>{v}</span>
          </button>
        ))}
      </div>

      {(currentView === Views.Missed || currentView === Views.Learning) &&
        chars.length > 0 && (
          <button
            className="btn btn--outlined learn-practice"
            onClick={() => practice(chars.slice(0, 8))}
          >
            <span>
              Practice {chars.length > 8 ? "the top 8" : "these"} in{" "}
              {skill === "receive" ? "Receive" : "Send"}
            </span>
          </button>
        )}

      {currentView === Views.Mixups ? (
        mixups.length === 0 ? (
          <p className="learn__hint learn__hint--empty">
            {emptyMessages[Views.Mixups]}
          </p>
        ) : (
          <ul className="learn-rows">
            {mixups.slice(0, 20).map(({ pair, count }) => (
              <li key={pair.join("")} className="learn-mixup">
                {pair.map((char) => (
                  <button
                    key={char}
                    className={clsx(
                      "learn-mixup__char",
                      player.playing === char && "learn-mixup__char--playing",
                    )}
                    onClick={() => player.play(char, alphaToMorse(char))}
                    aria-label={`Play ${char}`}
                  >
                    <b>{charLabel(char)}</b>
                    <MorseChar morse={alphaToMorse(char)} size="sm" />
                  </button>
                ))}
                <span className="learn-mixup__count">
                  {count} time{count === 1 ? "" : "s"}
                </span>
                <button
                  className="btn btn--outlined learn-mixup__practice"
                  onClick={() => practice(pair)}
                >
                  <span>Practice</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : chars.length === 0 ? (
        <p className="learn__hint learn__hint--empty">
          {emptyMessages[currentView]}
        </p>
      ) : (
        <ul className="learn-rows">
          {chars.map((char) => {
            const stat = stats[char];
            const accuracy = stat ? Math.round(stat.score * 100) : undefined;

            return (
              <li key={char}>
                <button
                  className={clsx(
                    "learn-row",
                    player.playing === char && "learn-row--playing",
                  )}
                  onClick={() => player.play(char, alphaToMorse(char))}
                >
                  <span className="learn-row__char">{char}</span>
                  <span className="learn-row__code">
                    <MorseChar morse={alphaToMorse(char)} size="md" />
                  </span>
                  {stat ? (
                    <span className="learn-row__stats">
                      <span className="learn-row__meter">
                        <i style={{ width: `${accuracy}%` }} />
                      </span>
                      <span>
                        {accuracy}% lately,{" "}
                        {misses(stat) > 0
                          ? `missed ${misses(stat)} of ${stat.attempts}`
                          : `${stat.attempts} right`}
                        {stat.time !== undefined &&
                          `, ${(Math.max(stat.time, 100) / 1000).toFixed(1)}s to answer`}
                        {(daysSince(stat) ?? 0) >= 2 &&
                          `. Last practiced ${daysSince(stat)} days ago`}
                      </span>
                    </span>
                  ) : (
                    <span className="learn-row__stats">
                      <span>Not tried yet</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <HistoryChart
        history={progress.history}
        practiceMs={progress.practiceMs}
      />
    </div>
  );
};
