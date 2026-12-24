import clsx from "clsx";
import { alphaToMorse } from "../data/alphaToMorse";
import "./Word.scss";
import { useAudioContext } from "../context/AudioContext";

export type Status = "empty" | "correct" | "incorrect" | "space";

interface Props {
  word: string | undefined;
  guess?: string | undefined;
  letterIndex?: number | undefined;
  // Shown in place of a character, e.g. "AR" for a prosign
  labels?: Record<string, string>;
  // Characters not yet answered stay hidden (copied by ear), from screen
  // readers too
  hidden?: boolean;
  // The speed to play a character at, when tapped
  unitTime?: number;
}

export const Word = ({
  word,
  guess,
  letterIndex,
  labels,
  hidden,
  unitTime,
}: Props) => {
  const { playMorse, isPlaying } = useAudioContext();

  let letterSize = "sm";

  if (word === undefined) return null;

  if (word.length < 2) {
    letterSize = "lg";
  } else if (word.length < 30) {
    letterSize = "md";
  }

  return (
    <div
      className={clsx(
        `word word--size-${letterSize}`,
        hidden && "word--hidden",
      )}
    >
      {word.length > 0 &&
        word.split("").map((letter, i) => {
          let statusClass = "";

          if (letterIndex !== undefined) {
            if (letter === " ") {
              statusClass = "space";
            } else if (i > letterIndex) {
              statusClass = "empty";
            } else if (i < letterIndex) {
              statusClass = "correct";
            } else if (guess !== undefined && guess !== letter) {
              statusClass = "incorrect";
            }
          }

          // Hidden until answered; a wrong guess shows it (see Word.scss)
          const concealed =
            hidden &&
            letterIndex !== undefined &&
            (i > letterIndex ||
              (i === letterIndex && statusClass !== "incorrect"));

          if (letter === " ") {
            return (
              <div key={i} className="slash" aria-hidden={hidden || undefined}>
                /
              </div>
            );
          }

          return (
            <button
              key={i}
              className={clsx(
                "letter",
                `letter--${statusClass}`,
                labels?.[letter] && "letter--prosign",
                i === letterIndex && "letter--current",
              )}
              onClick={() => {
                if (i !== letterIndex) return;

                playMorse(alphaToMorse(letter), { unitTime });
              }}
              disabled={isPlaying !== undefined}
              aria-label={
                concealed
                  ? i === letterIndex
                    ? "Current character, tap to hear it"
                    : "Character to come"
                  : undefined
              }
            >
              <span aria-hidden={concealed || undefined}>
                {labels?.[letter] ?? letter}
              </span>
            </button>
          );
        })}
    </div>
  );
};
