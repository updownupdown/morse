import { describe, expect, it } from "vitest";
import { PaddleEvent, simulateKeyer, toMorse } from "./keyer";

const hold = (
  paddle: "dit" | "dah",
  from: number,
  to: number,
): PaddleEvent[] => [
  { at: from, paddle, down: true },
  { at: to, paddle, down: false },
];

describe("keyer", () => {
  it("repeats a held paddle, each element followed by a one-unit space", () => {
    const sent = simulateKeyer("iambicA", hold("dit", 0, 5.5));
    expect(toMorse(sent)).toBe("...");
    expect(sent.map((e) => e.start)).toEqual([0, 2, 4]);

    const dahs = simulateKeyer("iambicA", hold("dah", 0, 4.5));
    expect(toMorse(dahs)).toBe("--");
    expect(dahs.map((e) => e.start)).toEqual([0, 4]);
  });

  it("finishes an element even when the paddle is let go at once", () => {
    expect(toMorse(simulateKeyer("iambicA", hold("dah", 0, 0.2)))).toBe("-");
  });

  it("remembers a quick tap of the other paddle during an element", () => {
    const sent = simulateKeyer("iambicA", [
      ...hold("dah", 0, 0.5),
      ...hold("dit", 1, 1.5),
    ]);
    expect(toMorse(sent)).toBe("-.");
    expect(sent[1].start).toBe(4);
  });

  // Dah pressed, then dit while it sounds, both let go during the 3rd element
  const squeeze = [...hold("dah", 0, 8.5), ...hold("dit", 1, 8.5)];

  it("alternates on a squeeze and stops on release in Iambic A", () => {
    expect(toMorse(simulateKeyer("iambicA", squeeze))).toBe("-.-");
  });

  it("adds the opposite element after a released squeeze in Iambic B", () => {
    expect(toMorse(simulateKeyer("iambicB", squeeze))).toBe("-.-.");
  });

  it("alternates even when the second paddle comes much later", () => {
    const late = [...hold("dah", 0, 12.5), ...hold("dit", 5, 12.5)];
    // Dah, dah, then alternating from the moment both are held
    expect(toMorse(simulateKeyer("iambicA", late))).toBe("--.-");
  });

  it("lets the paddle pressed last take over in Ultimatic", () => {
    expect(toMorse(simulateKeyer("ultimatic", squeeze))).toBe("-...");
  });

  it("goes back to the paddle still held when the last one is let go in Ultimatic", () => {
    const sent = simulateKeyer("ultimatic", [
      ...hold("dah", 0, 14.5),
      ...hold("dit", 1, 5.5),
    ]);
    expect(toMorse(sent)).toBe("-.---");
  });

  it("adds nothing in Iambic B when the paddles were never squeezed", () => {
    expect(toMorse(simulateKeyer("iambicB", hold("dit", 0, 3.5)))).toBe("..");
  });
});
