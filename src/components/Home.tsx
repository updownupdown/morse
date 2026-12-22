import { useContext } from "react";
import "./Home.scss";
import {
  dailyGoalMinutes,
  ModeIcons,
  Modes,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { modeToHash } from "../hooks/useHashRoute";
import { ArrowRightIcon } from "../icons/ArrowRightIcon";
import { ChevronRightIcon } from "../icons/LineIcons";
import { useProgress } from "../context/ProgressContext";
import {
  knownCount,
  kochOrder,
  practiceToday,
  streak,
} from "../progress/progress";

export type HomeLink = {
  mode: Modes;
  title: string;
  desc: string;
};

const sections: { title: string; links: HomeLink[] }[] = [
  {
    title: "Practice",
    links: [
      { mode: Modes.Receive, title: "Receive", desc: "Copy Morse by ear" },
      { mode: Modes.Send, title: "Send", desc: "Key words and letters" },
      { mode: Modes.OnAir, title: "On Air", desc: "Hold a conversation" },
    ],
  },
  {
    title: "Reference",
    links: [
      { mode: Modes.Learn, title: "Learn", desc: "Every code, with sound" },
      {
        mode: Modes.Translate,
        title: "Translate",
        desc: "Text to Morse and back",
      },
    ],
  },
];

export const HomeTile = ({ mode, title, desc }: HomeLink) => {
  const { setSelectedMode } = useContext(MorseContext);

  return (
    <a
      className="home-tile"
      href={modeToHash(mode)}
      onClick={(e) => {
        e.preventDefault();
        setSelectedMode(mode);
      }}
    >
      <span className="home-tile__icon">{ModeIcons[mode]}</span>
      <span className="home-tile__text">
        <span>{title}</span>
        <span>{desc}</span>
      </span>
      <ChevronRightIcon />
    </a>
  );
};

// Today's practice against the daily goal
const TodayGoal = () => {
  const { settings } = useContext(MorseContext);
  const { progress } = useProgress();
  const goal = dailyGoalMinutes[settings[Setting.DailyGoal]] ?? 0;
  if (goal === 0) return null;

  const minutes = Math.floor(practiceToday(progress) / 60000);
  const share = Math.min(minutes / goal, 1);
  const days = streak(progress.days);
  const radius = 16;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className={`home-today ${share >= 1 ? "home-today--met" : ""}`}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r={radius} />
        <circle
          cx="20"
          cy="20"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
        />
      </svg>
      <span className="home-today__text">
        <b>
          {share >= 1
            ? `Goal met: ${minutes} min today`
            : `${minutes} of ${goal} min today`}
        </b>
        <span>
          {days > 1 ? `${days}-day streak` : "Daily goal, set in Settings"}
        </span>
      </span>
    </div>
  );
};

export const Home = () => {
  const { setSelectedMode, lastPracticeMode, hasPracticed } =
    useContext(MorseContext);
  const { progress } = useProgress();
  const known = knownCount(progress, kochOrder);
  const days = streak(progress.days);

  return (
    <div className="home">
      <button
        className="home-continue"
        onClick={() => setSelectedMode(lastPracticeMode)}
      >
        <span className="home-continue__text">
          <span>
            {hasPracticed
              ? days > 1
                ? `${days}-day streak. Keep it going`
                : "Pick up where you left off"
              : "New here? Start with two characters"}
          </span>
          <span>
            {hasPracticed ? `Continue: ${lastPracticeMode}` : "Auto practice"}
          </span>
          <span className="home-continue__meter">
            <div style={{ width: `${(known / kochOrder.length) * 100}%` }} />
          </span>
          <span>
            {known} of {kochOrder.length} characters known
          </span>
        </span>
        <ArrowRightIcon />
      </button>

      <TodayGoal />

      {sections.map((section) => (
        <section key={section.title} className="home-section">
          <h2>{section.title}</h2>
          <div className="home-section__tiles">
            {section.links.map((link) => (
              <HomeTile key={link.mode} {...link} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};
