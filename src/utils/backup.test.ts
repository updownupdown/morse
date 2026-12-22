import { describe, expect, it } from "vitest";
import { readBackup } from "./backup";

const backup = (data: Record<string, unknown>, extra = {}) =>
  JSON.stringify({ app: "MorsePlay", version: 1, savedAt: "", data, ...extra });

describe("readBackup", () => {
  it("accepts a backup with progress", () => {
    const result = readBackup(backup({ progressv1: "{}", settingsv6: "{}" }));
    expect(result).toEqual({ data: { progressv1: "{}", settingsv6: "{}" } });
  });

  it("turns away other files", () => {
    expect(readBackup("not json")).toHaveProperty("error");
    expect(readBackup(JSON.stringify({ hello: 1 }))).toHaveProperty("error");
    expect(readBackup(backup({ settingsv6: "{}" }))).toHaveProperty("error");
    expect(
      readBackup(backup({ progressv1: "{}" }, { version: 9 })),
    ).toHaveProperty("error");
  });
});
