// Everything the app keeps (progress, settings, choices) lives in this
// browser's storage. A backup is a copy of it in a file, so it can move to
// another device or survive clearing the browser.

const app = "MorsePlay";
const version = 1;
// The one key a backup must hold to be worth restoring
const requiredKey = "progressv1";

export type Backup = {
  app: string;
  version: number;
  savedAt: string;
  data: Record<string, string>;
};

export function makeBackup(storage: Storage = localStorage): Backup {
  const data: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key === null) continue;
    const value = storage.getItem(key);
    if (value !== null) data[key] = value;
  }
  return { app, version, savedAt: new Date().toISOString(), data };
}

// Checks a file's text; returns the data to restore, or an error to show
export function readBackup(
  text: string,
): { data: Record<string, string> } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "That file isn't a MorsePlay backup." };
  }

  const backup = parsed as Partial<Backup>;
  if (
    backup?.app !== app ||
    typeof backup.data !== "object" ||
    backup.data === null
  ) {
    return { error: "That file isn't a MorsePlay backup." };
  }
  if (typeof backup.version !== "number" || backup.version > version) {
    return { error: "That backup is from a newer version of the app." };
  }

  const data: Record<string, string> = {};
  Object.entries(backup.data).forEach(([key, value]) => {
    if (typeof value === "string") data[key] = value;
  });
  if (!(requiredKey in data)) {
    return { error: "That backup has no progress in it." };
  }
  try {
    JSON.parse(data[requiredKey]);
  } catch {
    return { error: "That backup's progress is damaged." };
  }
  return { data };
}

// Replaces what's stored with the backup's contents
export function restoreBackup(
  data: Record<string, string>,
  storage: Storage = localStorage,
) {
  storage.clear();
  Object.entries(data).forEach(([key, value]) => storage.setItem(key, value));
}

export function downloadBackup() {
  const backup = makeBackup();
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `morseplay-backup-${backup.savedAt.slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
