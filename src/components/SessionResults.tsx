import { useContext } from "react";
import "./SessionResults.scss";
import {
  KeyTypes,
  Modes,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { alphaToMorse, prosignLabels } from "../data/alphaToMorse";
import { effectiveWPM } from "../utils/utils";
import { sendTiming } from "../morse/sendTiming";

const seconds = (ms: number) => `${(Math.max(ms, 100) / 1000).toFixed(1)}s`;

// A character as shown: prosigns by name
export const charLabel = (char: string) => prosignLabels[char] ?? char;

// What the readouts show. Receive measures how fast you copy, so its speed
// is the speed you listened at (how fast you tap says nothing), next to how
// long your answers took. Send shows the speed you keyed at.
function useFigures() {
  const { stats, selectedMode, settings } = useContext(MorseContext);
  const receiving = selectedMode === Modes.Receive;
  const heard = Math.round(
    effectiveWPM(settings[Setting.UnitTime], settings[Setting.Farnsworth]),
  );

  return {
    stats,
    receiving,
    speed: receiving ? heard : Math.round(stats?.wpm ?? 0),
    speedLabel: receiving ? "WPM heard" : "WPM",
  };
}

// The timing tips for a straight key, once there's enough to go on
export function useTimingTips() {
  const { settings, selectedMode } = useContext(MorseContext);
  if (
    selectedMode !== Modes.Send ||
    settings[Setting.KeyType] !== KeyTypes.Straight
  ) {
    return undefined;
  }
  return sendTiming.feedback(settings[Setting.UnitTime]);
}

// The score from the session just finished, above its setup
export const SessionResults = ({
  onPractice,
}: {
  // Drill the characters that gave trouble
  onPractice?: (chars: string[]) => void;
}) => {
  const { phase } = useContext(MorseContext);
  const { stats, receiving, speed, speedLabel } = useFigures();
  const timing = useTimingTips();

  if (phase !== "stats" || !stats) return null;

  const accuracy = Math.round(stats.accuracy);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const trouble = stats.trouble ?? [];

  return (
    <div className="session-results" aria-live="polite">
      <div className="session-results__top">
        <div className="session-results__ring">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r={radius} />
            <circle
              cx="32"
              cy="32"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - accuracy / 100)}
            />
          </svg>
          <span>{accuracy}%</span>
        </div>

        <div className="session-results__text">
          <span>Session complete</span>
          <div className="session-results__figures">
            <div>
              <b>{speed}</b>
              <small>{speedLabel}</small>
            </div>
            {receiving && stats.avgResponseMs !== undefined ? (
              <div>
                <b>{seconds(stats.avgResponseMs)}</b>
                <small>per answer</small>
              </div>
            ) : (
              <div>
                <b>{stats.correct}</b>
                <small>correct</small>
              </div>
            )}
            <div>
              <b>{stats.incorrect}</b>
              <small>mistake{stats.incorrect === 1 ? "" : "s"}</small>
            </div>
          </div>
        </div>
      </div>

      {timing && (
        <p className="session-results__timing">
          {timing.tips.length > 0
            ? timing.tips[0]
            : "Even timing. Nicely keyed"}
        </p>
      )}

      {trouble.length > 0 && (
        <div className="session-results__trouble">
          <span>Missed or slow</span>
          <div className="session-results__chars">
            {trouble.slice(0, 8).map((char) => (
              <span key={char} title={alphaToMorse(char)}>
                {charLabel(char)}
              </span>
            ))}
          </div>
          {onPractice && (
            <button
              className="btn btn--outlined"
              onClick={() => onPractice(trouble.slice(0, 8))}
            >
              <span>Practice these</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// Live readouts while a session runs
// `wpm` stands in for the usual listening speed (e.g. the callsign trainer's)
export const SessionMeters = ({ wpm }: { wpm?: number }) => {
  const figures = useFigures();
  const { stats, receiving, speedLabel } = figures;
  const speed = wpm ?? figures.speed;
  const s = stats;
  const answered = s ? s.correct + s.incorrect : 0;
  // Recent accuracy, once there's some: it moves with how you're doing now
  const accuracy = s?.recentAccuracy ?? s?.accuracy ?? 0;

  return (
    <div className="session-meters" aria-live="off">
      <div>
        <b>{speed}</b>
        <small>{speedLabel}</small>
      </div>
      <div>
        <b>{answered > 0 ? Math.round(accuracy) : "–"}</b>
        <small>
          {s?.recentAccuracy !== undefined ? "recent accuracy %" : "accuracy %"}
        </small>
      </div>
      {receiving ? (
        <div>
          <b>
            {s?.avgResponseMs !== undefined ? seconds(s.avgResponseMs) : "–"}
          </b>
          <small>per answer</small>
        </div>
      ) : (
        <div>
          <b>{s ? s.charsDone : 0}</b>
          <small>characters</small>
        </div>
      )}
    </div>
  );
};

// Shown once Auto practice brings in a new character
export const UnlockedNotice = ({ char }: { char?: string }) => {
  if (!char) return null;

  return (
    <div className="unlocked-notice" role="status">
      <span className="unlocked-notice__led" aria-hidden="true" />
      <span>
        New character: <b>{char}</b>
      </span>
      <span className="unlocked-notice__code">
        {alphaToMorse(char).replace(/\./g, "·").replace(/-/g, "–")}
      </span>
    </div>
  );
};

// A pause between batches, after a while at it
export const BreakCard = ({
  onResume,
  onFinish,
}: {
  onResume: () => void;
  onFinish: () => void;
}) => (
  <div className="break-card" role="status">
    <b>Time for a short break</b>
    <span>
      Ten minutes in. A minute away helps what you practiced sink in, and keeps
      the next stretch sharp.
    </span>
    <div className="break-card__buttons">
      <button className="btn btn--outlined" onClick={onFinish}>
        <span>Finish</span>
      </button>
      <button className="btn btn--outlined" onClick={onResume}>
        <span>Keep going</span>
      </button>
    </div>
  </div>
);
