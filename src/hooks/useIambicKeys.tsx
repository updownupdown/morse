import { useContext, useEffect, useRef, useState } from "react";
import {
  KeyTypes,
  Menus,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { maxCodeLength } from "../data/alphaToMorse";
import { KeyInputProps, useCharQueue } from "./useCharQueue";
import { MorseChar } from "../components/MorseChar";
import { useAudioContext } from "../context/AudioContext";
import { Keyer, KeyerMode, Paddle } from "../morse/keyer";

const keyerModes: Partial<Record<KeyTypes, KeyerMode>> = {
  [KeyTypes.IambicA]: "iambicA",
  [KeyTypes.IambicB]: "iambicB",
  [KeyTypes.Ultimatic]: "ultimatic",
};

// Typing in a field shouldn't key anything
export function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return (
    !!el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.tagName === "SELECT" ||
      el.isContentEditable)
  );
}

export const useIambicKeys = (props: KeyInputProps) => {
  const { settings, selectedMenu } = useContext(MorseContext);
  const { playMorse } = useAudioContext();

  const { queue, queueRef, pushSymbol, startCharBreakTimeout, stopCharBreakTimeout } =
    useCharQueue(props);

  // Everything the keyer calls back into, current on every render
  const liveRef = useRef({
    settings,
    playMorse,
    pushSymbol,
    startCharBreakTimeout,
    stopCharBreakTimeout,
  });
  liveRef.current = {
    settings,
    playMorse,
    pushSymbol,
    startCharBreakTimeout,
    stopCharBreakTimeout,
  };

  // Paddles held, for the keys' pressed look
  const [pressState, setPressState] = useState({ dit: false, dah: false });

  const keyerRef = useRef<Keyer | null>(null);
  if (!keyerRef.current) {
    // Counted here as well as in the queue: elements can follow each
    // other faster than the queue's state catches up
    let sentInChar = 0;

    keyerRef.current = new Keyer(
      () => ({
        mode: keyerModes[liveRef.current.settings[Setting.KeyType]] ?? "iambicA",
        unitMs: liveRef.current.settings[Setting.UnitTime],
      }),
      {
        onElement: (paddle) => {
          if (queueRef.current.length === 0) sentInChar = 0;
          if (sentInChar >= maxCodeLength) return false;
          sentInChar++;

          const live = liveRef.current;
          live.stopCharBreakTimeout();
          live.pushSymbol(paddle === "dit" ? "." : "-");
          live.playMorse(paddle === "dit" ? "." : "-");
        },
        onIdle: () => {
          // The keyer goes idle after the space that follows an element;
          // gaps are measured from the end of the element itself
          liveRef.current.startCharBreakTimeout(
            liveRef.current.settings[Setting.UnitTime],
          );
        },
      },
    );
  }
  const keyer = keyerRef.current;

  function onKeyDown(paddle: Paddle) {
    keyer.press(paddle);
    setPressState(keyer.pressed);
  }

  function onKeyUp(paddle: Paddle) {
    keyer.release(paddle);
    setPressState(keyer.pressed);
  }

  function releaseAll() {
    keyer.release("dit");
    keyer.release("dah");
    setPressState(keyer.pressed);
  }

  const isPaddles = keyerModes[settings[Setting.KeyType]] !== undefined;
  const menuOpen = selectedMenu !== Menus.None;

  // ========== Keyboard: [ for dit, ] for dah =========== //
  useEffect(() => {
    if (!isPaddles || menuOpen) return;

    const paddleFor = (e: KeyboardEvent): Paddle | undefined =>
      e.key === "[" ? "dit" : e.key === "]" ? "dah" : undefined;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey || e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (isTypingTarget(e.target)) return;

      const paddle = paddleFor(e);
      if (!paddle) return;
      e.preventDefault();
      onKeyDown(paddle);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      const paddle = paddleFor(e);
      if (!paddle) return;
      e.preventDefault();
      onKeyUp(paddle);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    // A key let go while the window was in the background never reports
    // it; without this the keyer would repeat for ever
    window.addEventListener("blur", releaseAll);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", releaseAll);
    };
  }, [isPaddles, menuOpen]);

  // Opening a menu or switching to the straight key lets go of the paddles
  useEffect(() => {
    if (!isPaddles || menuOpen) releaseAll();
  }, [isPaddles, menuOpen]);

  // Silence on leaving the screen
  useEffect(() => () => keyer.stop(), []);

  const morseQueue =
    queue.length !== 0 ? <MorseChar morse={queue} size="xl" /> : null;

  return {
    morseQueue,
    onKeyDown,
    onKeyUp,
    queue,
    pressState,
  };
};
