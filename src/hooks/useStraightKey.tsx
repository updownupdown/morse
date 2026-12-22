import { useContext, useEffect, useRef, useState } from "react";
import {
  KeyTypes,
  Menus,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { maxCodeLength } from "../data/alphaToMorse";
import { PressClassifier } from "../morse/decoder";
import { sendTiming } from "../morse/sendTiming";
import { unitLengths } from "../data/alphaToMorse";
import { KeyInputProps, useCharQueue } from "./useCharQueue";
import { inProgressChar, MorseChar } from "../components/MorseChar";
import { useAudioContext } from "../context/AudioContext";
import { isTypingTarget } from "./useIambicKeys";

export const useStraightKey = (props: KeyInputProps) => {
  // ========== MAIN =========== //
  const { settings, selectedMenu } = useContext(MorseContext);

  // ========== QUEUE LOGIC =========== //
  const { queue, pushSymbol, startCharBreakTimeout, stopCharBreakTimeout } =
    useCharQueue(props);

  // Tells dits from dahs, following the sender's own rhythm
  const classifierRef = useRef(new PressClassifier(settings[Setting.UnitTime]));
  classifierRef.current.setUnit(settings[Setting.UnitTime]);

  // ========== PRESS LOGIC =========== //
  const { setIsPressed, isPressed } = useAudioContext();
  const [pressStart, setPressStart] = useState<number | null>(null);
  const pressStartRef = useRef(pressStart);
  pressStartRef.current = pressStart;

  useEffect(() => {
    if (pressStart === null) {
      startCharBreakTimeout();
    } else {
      stopCharBreakTimeout();
    }
  }, [pressStart]);

  // When the key last came up, to time the gaps inside a character
  const releasedAtRef = useRef<number | null>(null);

  // Presses
  function onPressDown() {
    if (isPressed || queue.length === maxCodeLength) return;

    const releasedAt = releasedAtRef.current;
    if (releasedAt !== null) {
      const gap = performance.now() - releasedAt;
      const charBreak = settings[Setting.UnitTime] * unitLengths.autoCharBreak;
      // Only gaps inside a character count; longer ones end it
      if (gap < charBreak) sendTiming.add({ kind: "gap", ms: gap });
    }

    setIsPressed(true);
    setPressStart(performance.now());
  }
  function onPressUp() {
    setIsPressed(false);

    if (pressStartRef.current !== null) {
      const duration = performance.now() - pressStartRef.current;
      // Cleared at once: pointer-up and lost-capture can both fire
      pressStartRef.current = null;
      const symbol = classifierRef.current.classify(duration);
      pushSymbol(symbol);
      sendTiming.add({ kind: symbol === "." ? "dit" : "dah", ms: duration });
      releasedAtRef.current = performance.now();
    }

    setPressStart(null);
  }

  // Keyboard support
  const active =
    settings[Setting.KeyType] === KeyTypes.Straight &&
    selectedMenu === Menus.None;

  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (isTypingTarget(e.target)) return;

      if (e.key === "." && !isPressed && queue.length < maxCodeLength) {
        onPressDown();
        e.preventDefault();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ".") {
        onPressUp();
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    // A key let go while the window was in the background never reports it
    window.addEventListener("blur", onPressUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", onPressUp);
    };
  }, [active, queue, settings, isPressed, pressStart]);

  // Elements, not components defined here: a component made afresh each
  // render would remount on every parent render (Morse Rain renders every
  // frame) and restart the growing bar's animation
  const morseQueue =
    queue.length !== 0 ? <MorseChar morse={queue} size="xl" /> : null;

  const morseProgress =
    pressStart !== null ? (
      <MorseChar morse={inProgressChar} size="xl" />
    ) : null;

  return {
    onPressDown,
    onPressUp,
    morseQueue,
    morseProgress,
    queue,
    isPressed,
  };
};
