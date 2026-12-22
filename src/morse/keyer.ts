// An electronic keyer for two paddles, as found in radios and keyer boxes.
//
// Holding one paddle repeats its element, each followed by a one-unit
// space. What happens when both are held ("squeezed") depends on the mode:
//
// - Iambic A: the paddles alternate (dit dah dit...). When both are let
//   go, the element already sounding finishes and the keyer stops.
// - Iambic B: the same, but a squeeze let go of during an element adds
//   one more element, the opposite of that one.
// - Ultimatic: the paddle pressed last takes over and repeats; let it go
//   and the one still held carries on.
//
// Both modes remember a paddle tapped while an element is sounding and
// send it next, so a quick tap is never lost.

export type Paddle = "dit" | "dah";
export type KeyerMode = "iambicA" | "iambicB" | "ultimatic";

export interface KeyerConfig {
  mode: KeyerMode;
  unitMs: number;
}

export interface KeyerCallbacks {
  // An element starts sounding; return false to refuse it (e.g. the
  // character is already as long as any can be)
  onElement: (paddle: Paddle) => boolean | void;
  // The keyer has gone quiet: the last element and its space are over
  onIdle: () => void;
}

export interface Timers {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (id: unknown) => void;
}

const browserTimers: Timers = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
};

export const opposite = (paddle: Paddle): Paddle =>
  paddle === "dit" ? "dah" : "dit";

// Element length in units, not counting the space after it
export const elementUnits = (paddle: Paddle) => (paddle === "dit" ? 1 : 3);

export class Keyer {
  private down = { dit: false, dah: false };
  private memory = { dit: false, dah: false };
  private sending: Paddle | undefined;
  private last: Paddle | undefined;
  private lastPressed: Paddle | undefined;
  // Both paddles were held at some point during the element sounding
  private squeezedDuring = false;
  private timer: unknown = null;

  constructor(
    private getConfig: () => KeyerConfig,
    private callbacks: KeyerCallbacks,
    private timers: Timers = browserTimers,
  ) {}

  get pressed() {
    return { ...this.down };
  }

  get busy() {
    return this.timer !== null;
  }

  press(paddle: Paddle) {
    if (this.down[paddle]) return;

    this.down[paddle] = true;
    this.lastPressed = paddle;

    if (this.busy) {
      // Sent once the current element (and its space) is over
      this.memory[paddle] = true;
      if (this.down.dit && this.down.dah) this.squeezedDuring = true;
    } else {
      this.send(paddle);
    }
  }

  release(paddle: Paddle) {
    this.down[paddle] = false;
  }

  // Let go of everything and fall silent at once
  stop() {
    if (this.timer !== null) this.timers.clearTimeout(this.timer);
    this.timer = null;
    this.down = { dit: false, dah: false };
    this.memory = { dit: false, dah: false };
    this.sending = undefined;
    this.last = undefined;
    this.squeezedDuring = false;
  }

  private send(paddle: Paddle) {
    if (this.callbacks.onElement(paddle) === false) {
      this.memory = { dit: false, dah: false };
      return;
    }

    const { unitMs } = this.getConfig();

    this.sending = paddle;
    this.last = paddle;
    this.memory[paddle] = false;
    this.squeezedDuring = this.down.dit && this.down.dah;

    this.timer = this.timers.setTimeout(
      () => this.finish(),
      (elementUnits(paddle) + 1) * unitMs,
    );
  }

  private finish() {
    this.timer = null;

    const done = this.sending!;
    this.sending = undefined;

    if (this.getConfig().mode === "iambicB" && this.squeezedDuring) {
      this.memory[opposite(done)] = true;
    }

    const next = this.next(done);
    if (next) {
      this.send(next);
    } else {
      this.callbacks.onIdle();
    }
  }

  private next(done: Paddle): Paddle | undefined {
    const wants = (p: Paddle) => this.down[p] || this.memory[p];
    const other = opposite(done);

    if (this.getConfig().mode === "ultimatic") {
      if (this.down.dit && this.down.dah) return this.lastPressed;
      if (this.memory[other]) return other;
      if (wants(done)) return done;
      if (wants(other)) return other;
      return undefined;
    }

    // Iambic: the opposite paddle first, so a squeeze alternates
    if (wants(other)) return other;
    if (wants(done)) return done;
    return undefined;
  }
}

// ========== Simulation (for tests and the diagrams) ========== //

export type PaddleEvent = {
  at: number; // in units
  paddle: Paddle;
  down: boolean;
};

export type SentElement = {
  paddle: Paddle;
  start: number; // in units
  units: number;
};

// Plays a script of paddle presses through a keyer on a pretend clock,
// counted in units, and returns what it sends
export function simulateKeyer(
  mode: KeyerMode,
  events: PaddleEvent[],
): SentElement[] {
  let now = 0;
  let nextId = 1;
  const pending = new Map<number, { at: number; fn: () => void }>();

  const timers: Timers = {
    setTimeout: (fn, ms) => {
      const id = nextId++;
      pending.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout: (id) => {
      pending.delete(id as number);
    },
  };

  const sent: SentElement[] = [];
  const keyer = new Keyer(
    () => ({ mode, unitMs: 1 }),
    {
      onElement: (paddle) => {
        sent.push({ paddle, start: now, units: elementUnits(paddle) });
      },
      onIdle: () => {},
    },
    timers,
  );

  const script = [...events].sort((a, b) => a.at - b.at);

  // Run until the script is done and the keyer has gone quiet
  for (let guard = 0; guard < 1000; guard++) {
    const timer = [...pending.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    const event = script[0];

    if (!timer && !event) break;

    // Timers due at the same moment as a paddle event go first: an element
    // ends before a paddle moved at that very instant is looked at
    if (timer && (!event || timer[1].at <= event.at)) {
      pending.delete(timer[0]);
      now = timer[1].at;
      timer[1].fn();
    } else {
      script.shift();
      now = event.at;
      if (event.down) keyer.press(event.paddle);
      else keyer.release(event.paddle);
    }
  }

  return sent;
}

export const toMorse = (elements: SentElement[]) =>
  elements.map((e) => (e.paddle === "dit" ? "." : "-")).join("");
