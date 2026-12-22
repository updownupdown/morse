import { useContext, useEffect, useState } from "react";
import { useProgress } from "../context/ProgressContext";
import { DeleteIcon } from "../icons/DeleteIcon";
import {
  defaultSettings,
  Menus,
  MorseContext,
  Setting,
  settingsSpecs,
} from "../context/MorseContext";
import "./SettingsModal.scss";
import { Modal } from "./Modal";
import { ResetIcon } from "../icons/ResetIcon";
import { alphaToMorse } from "../data/alphaToMorse";
import { CloseIcon } from "../icons/CloseIcon";
import { PlusIcon } from "../icons/PlusIcon";
import { MinusIcon } from "../icons/MinusIcon";
import clsx from "clsx";
import { SpeakerLineIcon, StopLineIcon } from "../icons/LineIcons";
import { canVibrate } from "../morse/signal";
import { PaletteIcon } from "../icons/PaletteIcon";
import {
  effectiveWPM,
  formatForCSSClass,
  unitToWPM,
  wpmToUnit,
} from "../utils/utils";
import { useAudioContext } from "../context/AudioContext";

interface SettingSliderProps {
  setting: Setting;
  // Show and set the value on another scale (e.g. unit time as WPM)
  scale?: {
    title: string;
    unit: string;
    min: number;
    max: number;
    step: number;
    toShown: (value: number) => number;
    fromShown: (shown: number) => number;
  };
}

export const SettingSlider = ({ setting, scale }: SettingSliderProps) => {
  const { settings, setSettings } = useContext(MorseContext);

  const specs = { ...settingsSpecs[setting], ...scale };
  const value = Number(settings[setting]);
  const shown = scale ? scale.toShown(value) : value;
  const isDefault = value === defaultSettings[setting];

  function setShown(newShown: number) {
    const clamped = Math.min(Math.max(newShown, specs.min!), specs.max!);
    setSettings({
      ...settings,
      [setting]: scale ? scale.fromShown(clamped) : clamped,
    });
  }

  if (
    specs.unit === undefined ||
    specs.min === undefined ||
    specs.max === undefined ||
    specs.step === undefined
  )
    return null;

  const step = specs.step;
  const rounded = Math.round(shown / step) * step;

  return (
    <div className="setting setting--slider">
      <div className="setting__left">
        <div className="setting__left__top">
          <div className="setting-title">
            <span>{specs.title}</span>
          </div>

          <button
            className="reset-btn"
            onClick={() => {
              setSettings({ ...settings, [setting]: defaultSettings[setting] });
            }}
            disabled={isDefault}
          >
            Reset
          </button>
        </div>

        <div className="setting__left__bottom">
          <div className="setting__left__bottom__value">
            {rounded}
            {specs.unit}
          </div>

          <input
            type="range"
            aria-label={specs.title}
            min={specs.min}
            max={specs.max}
            step={step}
            value={rounded}
            onChange={(e) => setShown(Number(e.target.value))}
          />
        </div>
      </div>
      <div className="setting__right">
        <button
          className="btn btn--small"
          aria-label={`Increase ${specs.title}`}
          onClick={() => setShown(rounded + step)}
          disabled={rounded >= specs.max}
        >
          <PlusIcon />
        </button>
        <button
          className="btn btn--small"
          aria-label={`Decrease ${specs.title}`}
          onClick={() => setShown(rounded - step)}
          disabled={rounded <= specs.min}
        >
          <MinusIcon />
        </button>
      </div>
    </div>
  );
};

// Speed is set in words per minute, and stored as the length of a unit
const speedScale = {
  title: "Speed",
  unit: " WPM",
  min: 5,
  max: 40,
  step: 1,
  toShown: unitToWPM,
  fromShown: wpmToUnit,
};

interface SettingButtonsProps {
  setting: Setting;
  onClose?: () => void;
}

export const SettingButtons = ({ setting, onClose }: SettingButtonsProps) => {
  const { settings, setSettings } = useContext(MorseContext);

  const specs = settingsSpecs[setting];
  const currentValue = settings[setting];
  const isKeySelector = setting === Setting.KeyType;

  if (!specs.values || typeof currentValue === "boolean") return null;

  function setThisSetting(newValue: string) {
    setSettings({ ...settings, [setting]: newValue });
  }

  return (
    <div
      className={`setting setting--buttons setting--${formatForCSSClass(setting)}`}
    >
      <div className="setting__left">
        <div className="setting__left__top">
          <div className="setting-title">
            <span>{specs.title}</span>
          </div>

          {onClose && (
            <button
              className="setting-close-btn"
              onClick={() => {
                onClose();
              }}
            >
              <CloseIcon />
            </button>
          )}

          {!isKeySelector && specs.hints?.[currentValue] && (
            <div className="setting__left__top__hint">
              <span>{specs.hints?.[currentValue]}</span>
            </div>
          )}
        </div>

        <div
          className={clsx(
            "button-menu",
            isKeySelector ? "button-menu--vertical" : "button-menu--horizontal",
          )}
        >
          {Object.values(specs.values).map((key) => {
            return (
              <button
                key={key}
                onClick={() => {
                  setThisSetting(key);
                  onClose && onClose();
                }}
                className={`btn-menu-item btn-menu-item--${currentValue === key ? "selected" : "not-selected"}`}
              >
                <span>{key}</span>

                {isKeySelector && specs.hints?.[key] && (
                  <span>{specs.hints?.[key]}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const SettingToggle = ({ setting }: SettingButtonsProps) => {
  const { settings, setSettings } = useContext(MorseContext);

  const specs = settingsSpecs[setting];
  const currentValue = settings[setting];

  if (typeof currentValue !== "boolean") return null;

  function setThisSetting(newValue: boolean) {
    setSettings({ ...settings, [setting]: newValue });
  }

  return (
    <button
      className="setting setting--toggle"
      role="switch"
      aria-checked={currentValue}
      onClick={() => {
        setThisSetting(!currentValue);
      }}
    >
      <div className="setting__left">
        <div className="setting-title">
          <span>{specs.title}</span>
          {specs.hint && <span>{specs.hint}</span>}
        </div>
      </div>

      <div className="setting__right">
        <div
          className={`setting-toggle setting-toggle--${currentValue ? "on" : "off"}`}
        >
          <div className="setting-toggle__plate" />
        </div>
      </div>
    </button>
  );
};

export const SettingsModal = () => {
  const { playMorse, stopMorse, isPlaying } = useAudioContext();
  const { setSettings, settings, setSelectedMenu } = useContext(MorseContext);
  const { resetProgress } = useProgress();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <Modal title="Settings">
      <div className="settings">
        <div className="settings__content">
          <SettingButtons setting={Setting.Hints} />
          <SettingButtons setting={Setting.AutoPlay} />

          <SettingSlider setting={Setting.UnitTime} scale={speedScale} />
          <SettingSlider setting={Setting.Farnsworth} />
          <SettingSlider setting={Setting.Frequency} />
          <SettingSlider setting={Setting.Volume} />

          <div className="settings__content__wpm">
            <div className="settings__content__wpm__text">
              <span>
                Letters at{" "}
                {Math.round(unitToWPM(settings[Setting.UnitTime]))} WPM
              </span>
              <span>
                Overall{" "}
                {Math.round(
                  effectiveWPM(
                    settings[Setting.UnitTime],
                    settings[Setting.Farnsworth],
                  ),
                )}{" "}
                WPM
              </span>
            </div>
            <button
              className={clsx(
                "btn btn--flex btn--outlined",
                isPlaying && "btn--stop",
              )}
              onClick={() => {
                if (isPlaying) {
                  stopMorse();
                } else {
                  playMorse(alphaToMorse("AB CD"));
                }
              }}
            >
              {isPlaying ? <StopLineIcon /> : <SpeakerLineIcon />}
              <span>{isPlaying ? "Stop" : "Sample"}</span>
            </button>
          </div>

          {canVibrate() && <SettingToggle setting={Setting.Vibrate} />}
          <SettingToggle setting={Setting.Flash} />

          <div className="settings__content__buttons">
            <button
              className="btn btn--flex btn--outlined"
              onClick={() => {
                setSettings(defaultSettings);
              }}
            >
              <ResetIcon />
              <span>Reset all settings</span>
            </button>

            {/* Two taps, as it can't be undone */}
            <button
              className={clsx(
                "btn btn--flex btn--outlined",
                confirmReset && "btn--stop",
              )}
              onClick={() => {
                if (confirmReset) {
                  resetProgress();
                  setConfirmReset(false);
                } else {
                  setConfirmReset(true);
                }
              }}
            >
              <DeleteIcon />
              <span>
                {confirmReset
                  ? "Tap again to erase progress"
                  : "Reset progress"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export const KeySettingsModal = () => (
  <Modal title="Settings">
    <div className="settings">
      <div className="settings__content">
        <SettingButtons setting={Setting.KeyType} />
      </div>
    </div>
  </Modal>
);
