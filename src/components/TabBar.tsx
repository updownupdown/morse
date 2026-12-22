import { useContext } from "react";
import clsx from "clsx";
import "./TabBar.scss";
import { Modes, MorseContext } from "../context/MorseContext";
import { modeToHash } from "../hooks/useHashRoute";
import {
  HomeLineIcon,
  KeyIcon,
  LearnIcon,
  TranslateLineIcon,
} from "../icons/LineIcons";

export const practiceModes = [Modes.Send, Modes.Receive, Modes.OnAir];

// A session is running: the tab bar gets out of the way of the key
export function isSessionPhase(phase: string) {
  return ["prepare", "guess", "practice"].includes(phase);
}

interface Props {
  placement: "top" | "bottom";
}

export const TabBar = ({ placement }: Props) => {
  const { selectedMode, setSelectedMode, lastPracticeMode, phase } =
    useContext(MorseContext);

  const tabs = [
    { title: "Home", mode: Modes.Home, icon: <HomeLineIcon /> },
    { title: "Learn", mode: Modes.Learn, icon: <LearnIcon /> },
    { title: "Practice", mode: lastPracticeMode, icon: <KeyIcon /> },
    { title: "Translate", mode: Modes.Translate, icon: <TranslateLineIcon /> },
  ];

  const hidden = isSessionPhase(phase);

  return (
    <nav
      className={clsx(
        "tab-bar",
        `tab-bar--${placement}`,
        hidden && "tab-bar--hidden",
      )}
      aria-label="Main"
      aria-hidden={hidden}
    >
      {tabs.map((tab) => {
        const isActive =
          tab.title === "Practice"
            ? practiceModes.includes(selectedMode)
            : selectedMode === tab.mode;

        return (
          <a
            key={tab.title}
            href={modeToHash(tab.mode)}
            className={clsx("tab", isActive && "tab--active")}
            aria-current={isActive ? "page" : undefined}
            tabIndex={hidden ? -1 : undefined}
            onClick={(e) => {
              e.preventDefault();
              setSelectedMode(tab.mode);
            }}
          >
            {tab.icon}
            <span>{tab.title}</span>
          </a>
        );
      })}
    </nav>
  );
};
