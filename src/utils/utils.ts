export const clamp = (val: number, min: number, max: number) =>
  Math.min(Math.max(val, min), max);

// The standard word, PARIS, is 50 units long, so at one unit of
// `unitMs` the character speed is 1200 / unitMs words per minute
export const unitToWPM = (unitMs: number) => 1200 / unitMs;
export const wpmToUnit = (wpm: number) => Math.round(1200 / wpm);

// The overall speed once gaps between characters and words are stretched
// by the Farnsworth factor. Of PARIS's 50 units, 19 are those gaps.
export function effectiveWPM(unitMs: number, farnsworth: number) {
  return 1200 / ((unitMs * (31 + 19 * farnsworth)) / 50);
}

export function calculateWPM(timeInMs: number, unitsSent: number) {
  const timeInSec = timeInMs / 1000;
  return (1.2 * unitsSent) / timeInSec;
}

export function conditionalPluralize(string: string, qty: number) {
  if (qty === 1 && string.charAt(string.length - 1) === "s") {
    return string.slice(0, -1);
  } else {
    return string;
  }
}

export function formatForCSSClass(string: string) {
  return string.replace(/[^a-zA-Z]/g, "").toLowerCase();
}
