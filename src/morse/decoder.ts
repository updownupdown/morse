import { alphaToMorseDict, unitLengths } from "../data/alphaToMorse";

export type MorseSymbol = "." | "-";

const morseToAlphaDict: Record<string, string> = Object.fromEntries(
  Object.entries(alphaToMorseDict).map(([char, code]) => [code, char]),
);

// "-.-" -> "K"; undefined if the code isn't a known character
export function decodeChar(code: string): string | undefined {
  return morseToAlphaDict[code];
}

// A press shorter than two units is a dit, anything longer a dah
export const defaultDitDahThreshold = 2;

// Tells dits from dahs on a straight key, and follows the sender's own
// rhythm: someone who keys a little slow or fast than the set speed still
// gets clean dits and dahs, because the threshold sits midway between
// the lengths they've actually been sending.
export class PressClassifier {
  private ditAvg: number | undefined;
  private dahAvg: number | undefined;

  constructor(
    private unitMs: number,
    private adaptRate = 0.25,
  ) {}

  setUnit(unitMs: number) {
    if (unitMs !== this.unitMs) {
      this.unitMs = unitMs;
      this.reset();
    }
  }

  reset() {
    this.ditAvg = undefined;
    this.dahAvg = undefined;
  }

  // Threshold in ms between a dit and a dah
  get threshold() {
    const nominal = this.unitMs * defaultDitDahThreshold;

    if (this.ditAvg === undefined || this.dahAvg === undefined) {
      return nominal;
    }

    // Never drift far from the configured speed
    const midpoint = (this.ditAvg + this.dahAvg) / 2;
    return Math.min(Math.max(midpoint, nominal * 0.6), nominal * 1.6);
  }

  classify(durationMs: number): MorseSymbol {
    const symbol: MorseSymbol = durationMs < this.threshold ? "." : "-";

    if (symbol === ".") {
      this.ditAvg = this.blend(this.ditAvg, durationMs);
    } else {
      // Ignore very long holds so one slip doesn't skew the average
      const capped = Math.min(durationMs, this.unitMs * 6);
      this.dahAvg = this.blend(this.dahAvg, capped);
    }

    return symbol;
  }

  private blend(avg: number | undefined, value: number) {
    return avg === undefined
      ? value
      : avg + (value - avg) * this.adaptRate;
  }
}

// How long to wait after the last element before deciding...
export function gapDurations(unitMs: number, farnsworth = 1) {
  const charBreak = unitMs * unitLengths.autoCharBreak;
  // The word gap is measured from the end of the last element too,
  // so it always lands after the character break
  const wordBreak = Math.max(
    unitMs * unitLengths["/"] * farnsworth,
    charBreak + unitMs,
  );

  return {
    // ...that the character is finished
    charBreak,
    // ...that the word is finished
    wordBreak,
  };
}
