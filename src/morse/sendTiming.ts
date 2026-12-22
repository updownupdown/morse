// How evenly a straight key is being worked: the lengths of dits, dahs and
// the gaps inside characters, compared with ideal timing (a dah is three
// dits; the gap between elements is one). Paddles time all of this for
// you, so this is only for the straight key.

export type TimingSample = { kind: "dit" | "dah" | "gap"; ms: number };

export type TimingFeedback = {
  // Average lengths, in ms
  dit: number;
  dah: number;
  gap?: number;
  // How long a dah is, in dits (ideal 3)
  dahRatio: number;
  // The speed the dits suggest, in WPM
  wpm: number;
  // What to work on, the most useful first; empty when timing is even
  tips: string[];
};

const minimumEach = 5;
const average = (list: number[]) =>
  list.reduce((a, b) => a + b, 0) / list.length;

export function timingFeedback(
  samples: TimingSample[],
  unitMs: number,
): TimingFeedback | undefined {
  const of = (kind: TimingSample["kind"]) =>
    samples.filter((s) => s.kind === kind).map((s) => s.ms);
  const dits = of("dit");
  const dahs = of("dah");
  const gaps = of("gap");
  if (dits.length < minimumEach || dahs.length < minimumEach) return undefined;

  const dit = average(dits);
  const dah = average(dahs);
  const gap = gaps.length >= minimumEach ? average(gaps) : undefined;
  const dahRatio = dah / dit;
  const wpm = 1200 / dit;
  const setWpm = 1200 / unitMs;
  const tips: string[] = [];

  if (dahRatio < 2.4) {
    tips.push(`Dahs a bit short: ${dahRatio.toFixed(1)}× a dit, aim for 3×`);
  } else if (dahRatio > 3.8) {
    tips.push(`Dahs a bit long: ${dahRatio.toFixed(1)}× a dit, aim for 3×`);
  }

  if (gap !== undefined) {
    const gapRatio = gap / dit;
    if (gapRatio > 1.8) {
      tips.push("Gaps inside letters a bit long: keep the parts together");
    } else if (gapRatio < 0.6) {
      tips.push("Gaps inside letters a bit short: leave a dit's space");
    }
  }

  if (wpm < setWpm * 0.65) {
    tips.push(
      `Keying at about ${Math.round(wpm)} WPM, slower than the ${Math.round(setWpm)} set`,
    );
  } else if (wpm > setWpm * 1.5) {
    tips.push(
      `Keying at about ${Math.round(wpm)} WPM, faster than the ${Math.round(setWpm)} set`,
    );
  }

  return { dit, dah, gap, dahRatio, wpm, tips };
}

// The samples of the current session. Kept outside React: the key adds
// to it on every press, and screens read it when they render.
class SendTiming {
  private samples: TimingSample[] = [];

  add(sample: TimingSample) {
    this.samples.push(sample);
    // The latest few hundred are plenty, and keep up with improvement
    if (this.samples.length > 400) this.samples.splice(0, 100);
  }

  reset() {
    this.samples = [];
  }

  feedback(unitMs: number) {
    return timingFeedback(this.samples, unitMs);
  }
}

export const sendTiming = new SendTiming();
