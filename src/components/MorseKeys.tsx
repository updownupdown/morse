import React, { useContext, useState } from "react";
import "./MorseKeys.scss";
import {
  KeyTypes,
  KeyTypesNames,
  Menus,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { maxCodeLength } from "../data/alphaToMorse";
import { MorseChar } from "./MorseChar";
import { useStraightKey } from "../hooks/useStraightKey";
import { useIambicKeys } from "../hooks/useIambicKeys";
import { KeyInputProps } from "../hooks/useCharQueue";
import { SettingButtons } from "./SettingsModal";
import clsx from "clsx";
import { ChevronDownIcon, KeyIcon } from "../icons/LineIcons";

interface Props extends KeyInputProps {
  hint?: string;
}

function capturePointer(e: React.PointerEvent<HTMLButtonElement>) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {}
}

export const MorseKeys = ({ hint, ...keyInput }: Props) => {
  const { settings, selectedMenu, phase } = useContext(MorseContext);

  const [selectKeyType, setSelectKeyType] = useState(false);

  // Straight key
  const {
    onPressDown: straightOnKeyDown,
    onPressUp: straightOnKeyUp,
    morseQueue: straightMorseQueue,
    morseProgress: straightMorseProgress,
    queue: straightQueue,
    isPressed: straightIsPressed,
  } = useStraightKey(keyInput);

  // Iambic keys
  const {
    morseQueue: iambicMorseQueue,
    onKeyDown: iambicOnKeyDown,
    onKeyUp: iambicOnKeyUp,
    queue: iambicQueue,
    pressState: iambicPressState,
  } = useIambicKeys(keyInput);

  return (
    <div
      className={clsx(
        "morse-keys",
        ["prepare", "standby", "stats"].includes(phase) &&
          "morse-keys--hide-keys",
      )}
    >
      <div className="morse-keys__top">
        <div className="morse-keys__top__morse-queue">
          {settings[Setting.KeyType] === KeyTypes.Straight ? (
            <>
              {straightMorseQueue}
              {straightMorseProgress}
            </>
          ) : (
            iambicMorseQueue
          )}

          {hint && (
            <div key={hint} className="morse-hint">
              <MorseChar morse={hint} size="xl" />
            </div>
          )}
        </div>

        <button
          className="morse-keys__top__change"
          aria-label={`Key: ${KeyTypesNames[settings[Setting.KeyType]]}. Change`}
          onClick={() => {
            setSelectKeyType(true);
          }}
        >
          <KeyIcon />
          <span>{KeyTypesNames[settings[Setting.KeyType]]}</span>
          <ChevronDownIcon />
        </button>
      </div>

      <div className="morse-keys__keys">
        {settings[Setting.KeyType] === KeyTypes.Straight ? (
          <button
            className={clsx(
              "morse-key morse-key--straight",
              straightIsPressed && "morse-key--pressed",
            )}
            onPointerDown={(e) => {
              // Keep the press alive if the finger drifts off the key
              capturePointer(e);
              straightOnKeyDown();
            }}
            onPointerUp={straightOnKeyUp}
            onPointerCancel={straightOnKeyUp}
            onLostPointerCapture={straightOnKeyUp}
            disabled={
              straightQueue?.length === maxCodeLength ||
              selectedMenu !== Menus.None
            }
          >
            Tap/hold
          </button>
        ) : (
          <>
            <button
              className={clsx(
                "morse-key morse-key--dit",
                iambicPressState.dit !== undefined && "morse-key--pressed",
              )}
              onPointerDown={(e) => {
                e.preventDefault();
                capturePointer(e);
                iambicOnKeyDown("dit");
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                iambicOnKeyUp("dit");
              }}
              onPointerCancel={(e) => {
                e.preventDefault();
                iambicOnKeyUp("dit");
              }}
              disabled={
                iambicQueue.length === maxCodeLength ||
                selectedMenu !== Menus.None
              }
            >
              <div />
            </button>
            <button
              className={clsx(
                "morse-key morse-key--dah",
                iambicPressState.dah !== undefined && "morse-key--pressed",
              )}
              onPointerDown={(e) => {
                e.preventDefault();
                capturePointer(e);
                iambicOnKeyDown("dah");
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                iambicOnKeyUp("dah");
              }}
              onPointerCancel={(e) => {
                e.preventDefault();
                iambicOnKeyUp("dah");
              }}
              disabled={
                iambicQueue.length === maxCodeLength ||
                selectedMenu !== Menus.None
              }
            >
              <div />
            </button>
          </>
        )}
      </div>

      {/* Switch keyboard modal */}
      {selectKeyType && (
        <>
          <div
            className="key-selector-modal-mask"
            onClick={() => {
              setSelectKeyType(false);
            }}
          />
          <div className="key-selector-modal">
            <SettingButtons
              setting={Setting.KeyType}
              onClose={() => {
                setSelectKeyType(false);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
};
