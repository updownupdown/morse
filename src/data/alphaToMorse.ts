export const maxCodeLength = 6;

// ========== Prosigns ========== //
// Procedural signals sent as one run-together code. Four share a code with
// a punctuation mark; SK gets a private character of its own.
export const skChar = "\uE000";
export const prosignLabels: Record<string, string> = {
  "+": "AR",
  "&": "AS",
  "=": "BT",
  "(": "KN",
  [skChar]: "SK",
};
export const prosignChars = Object.keys(prosignLabels);
export const invalidCharText = "Invalid";

interface DictionaryListing {
  [letter: string]: string;
}

export function alphaToMorse(alpha: string) {
  const splitAlpha = alpha.split("");
  const morse: string[] = [];

  if (splitAlpha.length !== 0) {
    splitAlpha.forEach((char) => {
      if (char === " ") {
        morse.push("/");
      } else {
        const match = alphaToMorseDict[char.toUpperCase()];
        morse.push(match ?? "�");
      }
    });
  }

  return morse.join(" ");
}

export const morseCleanupRegex = /[^-. /]/g;
export const isAllowedMorseRegex = /^[/. -]*$/;

export function sanitizeMorse(morse: string) {
  return morse
    .replaceAll(morseCleanupRegex, "")
    .replaceAll(/\/+/g, "/")
    .replaceAll(/\s+/g, " ")
    .replaceAll("/", " / ")
    .replaceAll(/\/+/g, "/")
    .replaceAll(/\s+/g, " ");
}

export function morseToAlpha(morse: string) {
  const alpha: string[] = [];

  const morseWords = sanitizeMorse(morse).split("/");

  for (let w = 0; w < morseWords.length; w++) {
    // Word break between words; skip empty leading/trailing segments
    // (e.g. a trailing "/") so they don't add stray spaces
    if (morseWords[w].trim() === "") continue;
    if (alpha.length !== 0) {
      alpha.push(" ");
    }

    const morseChars = morseWords[w].split(" ");

    for (let l = 0; l < morseChars.length; l++) {
      if (morseChars[l] === "") continue;

      const match = Object.keys(alphaToMorseDict).find(
        (key) => alphaToMorseDict[key] === morseChars[l],
      );
      alpha.push(match === skChar ? "<SK>" : (match ?? "�"));
    }
  }

  return alpha.join("");
}

export type Unit = "." | "-" | " " | "/" | "dit" | "dah" | "autoCharBreak";

export const unitLengths: Record<Unit, number> = {
  dit: 1,
  dah: 3,
  autoCharBreak: 2.3,
  ".": 1,
  "-": 3,
  " ": 3,
  "/": 7,
};

export function calculateMorseUnitLength(morse: string) {
  let processedMorsed = sanitizeMorse(morse);

  // Don't overcount spaces around slashes
  processedMorsed = processedMorsed.replaceAll(" / ", "/");

  let totalLength = 0;

  for (let i = 0; i < processedMorsed.length; i++) {
    totalLength += unitLengths[processedMorsed[i] as Unit];

    // Add unit length if this and the next character are a dot or dash
    if (
      [".", "-"].includes(processedMorsed[i]) &&
      [".", "-"].includes(processedMorsed[i + 1])
    ) {
      totalLength += 1;
    }
  }

  return totalLength;
}

export const alphaToMorseDict: DictionaryListing = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  "0": "-----",
  ".": ".-.-.-",
  ";": "-.-.-.",
  ":": "---...",
  ",": "--..--",
  "!": "-.-.--",
  "?": "..--..",
  "&": ".-...",
  "@": ".--.-.",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  "+": ".-.-.",
  "-": "-....-",
  "=": "-...-",
  // SK has no character of its own; this stands in for it (see prosigns)
  [skChar]: "...-.-",
  "'": ".----.",
  '"': ".-..-.",
};
