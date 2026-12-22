import { useContext } from "react";
import clsx from "clsx";
import "./KeyTypePicker.scss";
import {
  KeyTypes,
  KeyTypesNames,
  MorseContext,
  Setting,
} from "../context/MorseContext";
import { decodeChar } from "../morse/decoder";
import { formatForCSSClass } from "../utils/utils";
import {
  KeyerMode,
  Paddle,
  PaddleEvent,
  SentElement,
  simulateKeyer,
  toMorse,
} from "../morse/keyer";

// ========== What each key does ========== //

type Held = { from: number; to: number };

type Example = {
  rows: { label: string; paddle?: Paddle; held: Held[] }[];
  sent: SentElement[];
  // When the paddles are let go, if that matters
  release?: number;
  // Elements sent after the paddles were let go
  extra?: number;
};

// The same squeeze for every paddle mode, so they can be compared:
// dah pressed, dit added while it sounds, both let go together
const squeezeHeld: Record<Paddle, Held> = {
  dah: { from: 0, to: 8.5 },
  dit: { from: 1, to: 8.5 },
};

const squeezeEvents: PaddleEvent[] = (["dah", "dit"] as Paddle[]).flatMap(
  (paddle) => [
    { at: squeezeHeld[paddle].from, paddle, down: true },
    { at: squeezeHeld[paddle].to, paddle, down: false },
  ],
);

function paddleExample(mode: KeyerMode): Example {
  const sent = simulateKeyer(mode, squeezeEvents);
  const release = squeezeHeld.dit.to;

  return {
    rows: [
      { label: "Dit", paddle: "dit", held: [squeezeHeld.dit] },
      { label: "Dah", paddle: "dah", held: [squeezeHeld.dah] },
    ],
    sent,
    release,
    extra: sent.filter((e) => e.start > release).length,
  };
}

// A straight key sounds exactly as long as it's held
const straightPresses: Held[] = [
  { from: 0, to: 1 },
  { from: 2, to: 5 },
  { from: 6, to: 7 },
];

const straightExample: Example = {
  rows: [{ label: "Key", held: straightPresses }],
  sent: straightPresses.map(({ from, to }) => ({
    paddle: to - from > 1 ? "dah" : "dit",
    start: from,
    units: to - from,
  })),
};

const keyTypeInfo: Record<
  KeyTypes,
  { summary: string; example: Example }
> = {
  [KeyTypes.Straight]: {
    summary:
      "One key. The sound lasts as long as you hold it: tap for a dit, hold for a dah.",
    example: straightExample,
  },
  [KeyTypes.IambicA]: {
    summary:
      "Two paddles. Hold one to repeat it; squeeze both to alternate. Stops when you let go.",
    example: paddleExample("iambicA"),
  },
  [KeyTypes.IambicB]: {
    summary:
      "Like Iambic A, but letting go of a squeeze adds one more element, the opposite of the last.",
    example: paddleExample("iambicB"),
  },
  [KeyTypes.Ultimatic]: {
    summary:
      "Two paddles. Squeeze both and the one pressed last takes over and repeats.",
    example: paddleExample("ultimatic"),
  },
};

// ========== Diagram ========== //

const span = 12; // units shown
const labelWidth = 42;
const letterWidth = 30;
const width = 280;
const unit = (width - labelWidth - letterWidth) / span;
const rowHeight = 22;
const barHeight = 10;

const x = (t: number) => labelWidth + t * unit;

const KeyDiagram = ({ example }: { example: Example }) => {
  const { rows, sent, release, extra = 0 } = example;
  // Room above for the "let go" mark
  const topPad = release !== undefined ? 18 : 2;
  const soundRow = rows.length;
  const height = topPad + (rows.length + 1) * rowHeight;
  const rowY = (i: number) => topPad + i * rowHeight + rowHeight / 2;

  const morse = toMorse(sent);
  const letter = decodeChar(morse);
  const firstExtra = sent.length - extra;

  return (
    <svg
      className="key-diagram"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Example: sends ${letter ?? morse}`}
    >
      {/* Time runs left to right */}
      {[...rows, { label: "Sound" }].map((row, i) => (
        <g key={row.label}>
          <text className="key-diagram__label" x={0} y={rowY(i)}>
            {row.label}
          </text>
          <line
            className="key-diagram__track"
            x1={labelWidth}
            x2={x(span)}
            y1={rowY(i)}
            y2={rowY(i)}
          />
        </g>
      ))}

      {/* How long each paddle (or the key) is held */}
      {rows.map((row, i) =>
        row.held.map((held, j) => (
          <rect
            key={`${i}-${j}`}
            className={clsx(
              "key-diagram__held",
              row.paddle && `key-diagram__held--${row.paddle}`,
            )}
            x={x(held.from)}
            y={rowY(i) - barHeight / 2}
            width={(held.to - held.from) * unit}
            height={barHeight}
            rx={barHeight / 2}
          />
        )),
      )}

      {/* What sounds */}
      {sent.map((element, i) => (
        <rect
          key={i}
          className={clsx(
            "key-diagram__sent",
            `key-diagram__sent--${element.paddle}`,
            i >= firstExtra && "key-diagram__sent--extra",
          )}
          x={x(element.start)}
          y={rowY(soundRow) - barHeight / 2}
          width={element.units * unit}
          height={barHeight}
          rx={barHeight / 2}
        />
      ))}

      {release !== undefined && (
        <g className="key-diagram__release">
          <line
            x1={x(release)}
            x2={x(release)}
            y1={topPad - 2}
            y2={rowY(soundRow) + barHeight / 2 + 2}
          />
          <text x={x(release)} y={topPad - 6}>
            let go
          </text>
        </g>
      )}

      <text
        className="key-diagram__letter"
        x={width - letterWidth / 2}
        y={rowY(soundRow)}
      >
        {letter ?? "?"}
      </text>
    </svg>
  );
};

// ========== Picker ========== //

interface Props {
  // Called once a key has been chosen
  onPick?: () => void;
}

export const KeyTypePicker = ({ onPick }: Props) => {
  const { settings, setSettings } = useContext(MorseContext);
  const current = settings[Setting.KeyType];

  return (
    <div className="key-picker" role="radiogroup" aria-label="Key type">
      {Object.values(KeyTypes).map((keyType) => {
        const info = keyTypeInfo[keyType];
        const selected = keyType === current;

        return (
          <button
            key={keyType}
            role="radio"
            aria-checked={selected}
            aria-label={KeyTypesNames[keyType]}
            aria-describedby={`key-summary-${formatForCSSClass(keyType)}`}
            className={clsx(
              "key-option",
              selected && "key-option--selected",
            )}
            onClick={() => {
              setSettings({ ...settings, [Setting.KeyType]: keyType });
              onPick?.();
            }}
          >
            <span className="key-option__head">
              <span className="key-option__name">
                {KeyTypesNames[keyType]}
              </span>
              <span className="key-option__radio" aria-hidden="true" />
            </span>
            <span
              className="key-option__summary"
              id={`key-summary-${formatForCSSClass(keyType)}`}
            >
              {info.summary}
            </span>
            <KeyDiagram example={info.example} />
          </button>
        );
      })}

      <p className="key-picker__keys-hint">
        On a keyboard: <kbd>.</kbd> is the straight key, <kbd>[</kbd> and{" "}
        <kbd>]</kbd> are the dit and dah paddles.
      </p>
    </div>
  );
};
