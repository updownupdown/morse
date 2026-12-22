import { useContext, useEffect, useRef, useState } from "react";
import {
  alphaToMorse,
  morseToAlpha,
  isAllowedMorseRegex,
  sanitizeMorse,
} from "../data/alphaToMorse";
import { useLocalStorage } from "../hooks/useLocalStorage";
import "./Translate.scss";
import clsx from "clsx";
import { SpeakerLineIcon, StopLineIcon } from "../icons/LineIcons";
import { DeleteIcon } from "../icons/DeleteIcon";
import { PasteIcon } from "../icons/PasteIcon";
import { CopyIcon } from "../icons/CopyIcon";
import { useAudioContext } from "../context/AudioContext";
import { MorseContext, Setting } from "../context/MorseContext";
import { buildSchedule } from "../morse/timing";

// When each character of a message starts sounding, in ms from the start
// of playback. Each character's first tone is its start.
export function charStartTimes(
  morse: string,
  unitMs: number,
  farnsworth: number,
): number[] {
  const { tones } = buildSchedule(morse, unitMs, farnsworth);
  const codes = morse.split(/[ /]+/).filter(Boolean);
  const starts: number[] = [];
  let tone = 0;
  codes.forEach((code) => {
    const elements = code.replace(/[^.-]/g, "").length;
    starts.push(tones[tone]?.start ?? 0);
    tone += elements;
  });
  return starts;
}

// Read-only output, with each character (or code) kept whole on a line,
// and the one playing lit up
const Output = ({
  tokens,
  active,
  morse,
}: {
  // Characters (or codes), with " " (or "/") between words
  tokens: string[];
  // Index of the playing character, counting characters only
  active: number | undefined;
  morse?: boolean;
}) => {
  let index = 0;

  return (
    <div
      className={clsx("translate-output", morse && "translate-output--morse")}
      aria-live="off"
    >
      {tokens.map((token, i) => {
        const isGap = token === " " || token === "/";
        if (isGap) {
          return (
            <span key={i} className="translate-output__gap">
              {morse ? "/" : " "}
            </span>
          );
        }
        const charIndex = index++;
        return (
          <span
            key={i}
            className={clsx(
              "translate-output__char",
              charIndex === active && "translate-output__char--active",
            )}
          >
            {token}
          </span>
        );
      })}
    </div>
  );
};

export const Translate = () => {
  const { playMorse, stopMorse, isPlaying } = useAudioContext();
  const { settings } = useContext(MorseContext);

  // The character playing, lit in the output
  const [active, setActive] = useState<number | undefined>(undefined);
  const playTimersRef = useRef<number[]>([]);

  function clearPlayTimers() {
    playTimersRef.current.forEach((t) => clearTimeout(t));
    playTimersRef.current = [];
    setActive(undefined);
  }

  useEffect(() => clearPlayTimers, []);

  const [alpha, setAlpha] = useLocalStorage("convertedAlpha", "");
  const [morse, setMorse] = useLocalStorage("convertedMorse", "");
  const [isAlphaInput, setIsAlphaInput] = useLocalStorage(
    "translateDirection",
    true,
  );

  const clearAlpha = () => {
    setAlpha("");
  };

  const clearMorse = () => {
    setMorse("");
  };

  function playPauseMorse() {
    clearPlayTimers();
    if (isPlaying) {
      stopMorse();
      return;
    }

    const clean = sanitizeMorse(morse).trim();
    const starts = charStartTimes(
      clean,
      settings[Setting.UnitTime],
      settings[Setting.Farnsworth],
    );
    // Playback starts a moment after it's asked for (see useAudio)
    const lead = 30;
    playTimersRef.current = starts.map((start, i) =>
      window.setTimeout(() => setActive(i), lead + start),
    );
    playMorse(clean).then(() => clearPlayTimers());
  }

  const [showCopiedTextToast, setShowCopiedTextToast] = useState(false);

  async function copyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setShowCopiedTextToast(true);
    } catch (err) {}
  }

  const timeoutRef = useRef<number>(null);

  useEffect(() => {
    timeoutRef.current = setTimeout(() => {
      setShowCopiedTextToast(false);
    }, 4000);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [showCopiedTextToast]);

  async function pasteTextAlpha() {
    try {
      const alpha = await navigator.clipboard.readText();
      setAlpha((prev) => prev + alpha);
    } catch (err) {}
  }

  async function pasteTextMorse() {
    try {
      const morse = await navigator.clipboard.readText();
      setMorse((prev) => prev + morse);
    } catch (err) {}
  }

  useEffect(() => {
    if (isAlphaInput) {
      setMorse(alphaToMorse(alpha));
    }
  }, [alpha]);

  useEffect(() => {
    if (!isAlphaInput) {
      setAlpha(morseToAlpha(morse));
    }
  }, [morse]);

  return (
    <div className="translate">
      <div className="button-menu">
        <button
          className={`btn-menu-item btn-menu-item--${isAlphaInput ? "selected" : "not-selected"}`}
          onClick={() => {
            setIsAlphaInput(true);
          }}
        >
          Text to Morse
        </button>
        <button
          className={`btn-menu-item btn-menu-item--${!isAlphaInput ? "selected" : "not-selected"}`}
          onClick={() => {
            setIsAlphaInput(false);
          }}
        >
          Morse to Text
        </button>
      </div>

      <div
        className={clsx(
          "translate-copied-toast",
          showCopiedTextToast && "translate-copied-toast--visible",
        )}
      >
        Copied to clipboard!
      </div>

      <div
        className={clsx(
          "translate__inputs",
          !isAlphaInput && "translate__inputs--reverse",
        )}
      >
        {/* Text */}
        <div className="translate__inputs__input">
          <div className="translate-header">
            {!isAlphaInput && (
              <button
                className="btn btn--small"
                onClick={() => {
                  copyText(alpha);
                }}
                disabled={!alpha.length}
              >
                <CopyIcon />
                <span>Copy</span>
              </button>
            )}

            {isAlphaInput && (
              <>
                <button className="btn btn--small" onClick={pasteTextAlpha}>
                  <PasteIcon />
                  <span>Paste</span>
                </button>
                <button
                  className="btn btn--small"
                  onClick={clearAlpha}
                  disabled={!alpha.length}
                >
                  <DeleteIcon />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>

          {!isAlphaInput ? (
            <Output tokens={[...alpha]} active={active} />
          ) : (
            <textarea
              name="alpha"
              className="translate-alpha"
              placeholder={!isAlphaInput ? "" : "Enter text"}
              value={alpha}
              onChange={(e) => {
                const pointer = e.target.selectionStart;
                const element = e.target;

                setAlpha(e.target.value);

                window.requestAnimationFrame(() => {
                  element.selectionStart = pointer;
                  element.selectionEnd = pointer;
                });
              }}
              onPaste={(e) => {
                setAlpha((prev) => prev + e.clipboardData.getData("Text"));
              }}
            />
          )}
        </div>

        {/* Morse */}
        <div className="translate__inputs__input">
          <div className="translate-header">
            <button
              className={clsx(
                "btn btn--small btn--play-stop",
                isPlaying && "btn--stop",
              )}
              onClick={playPauseMorse}
              disabled={!morse.length}
            >
              {isPlaying ? <StopLineIcon /> : <SpeakerLineIcon />}
              <span>{isPlaying ? "Stop" : "Play"}</span>
            </button>

            {isAlphaInput && (
              <button
                className="btn btn--small"
                onClick={() => {
                  copyText(morse);
                }}
                disabled={!morse.length}
              >
                <CopyIcon />
                <span>Copy</span>
              </button>
            )}

            {!isAlphaInput && (
              <>
                <button className="btn btn--small" onClick={pasteTextMorse}>
                  <PasteIcon />
                  <span>Paste</span>
                </button>
                <button
                  className="btn btn--small btn--delete"
                  onClick={clearMorse}
                  disabled={!morse.length}
                >
                  <DeleteIcon />
                  <span>Clear</span>
                </button>
              </>
            )}
          </div>

          {isAlphaInput ? (
            <Output
              tokens={morse.split(" ").filter(Boolean)}
              active={active}
              morse
            />
          ) : (
            <textarea
              name="morse"
              className="translate-morse"
              value={morse}
              placeholder={
                isAlphaInput ? "" : 'Use ".", "-", spaces, or slashes'
              }
              onKeyDown={(e) => {
                if (e.key.length === 1 && !isAllowedMorseRegex.test(e.key)) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
              onChange={(e) => {
                setMorse(e.target.value);
              }}
              onBlur={() => {
                setMorse(sanitizeMorse(morse));
              }}
              onPaste={(e) => {
                setMorse(
                  (prev) =>
                    prev + sanitizeMorse(e.clipboardData.getData("Text")),
                );
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};
