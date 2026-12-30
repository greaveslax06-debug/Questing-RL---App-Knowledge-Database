// Lines that explain how something works show in full the first time on a device, and short after
// that (docs/IMPLEMENTATION_SPEC.md, R11.6). Only this device remembers it: nothing is sent or saved
// with the character.

/** Every line that has a first time. A name is what the device remembers, so never change one. */
export type FirstTimeLine =
  | "grace"
  | "end-day"
  | "sleep-check-in"
  | "daily-focus"
  | "turn-in-amount"
  | "quest-upgrade"
  | "missed-day";

type Memory = Pick<Storage, "getItem" | "setItem">;

const key = (line: FirstTimeLine) => `questing-rl:seen:${line}`;

/**
 * Keeps track of what this device has shown. A line stays in full for the whole visit that first
 * showed it, so it never changes while it's being read. `memory` throws or is null where a browser
 * keeps nothing, and the line is then short from the second visit until the app is opened again.
 */
export function firstTimes(memory: () => Memory | null) {
  /** The visit each line was first shown on, since the app was opened. */
  const shownOn = new Map<FirstTimeLine, string>();
  return {
    isFirst(line: FirstTimeLine, visit: string): boolean {
      const first = shownOn.get(line);
      if (first !== undefined) return first === visit;
      try {
        return (memory()?.getItem(key(line)) ?? null) === null;
      } catch {
        return true;
      }
    },
    markShown(line: FirstTimeLine, visit: string): void {
      if (shownOn.has(line) || !this.isFirst(line, visit)) return;
      shownOn.set(line, visit);
      try {
        memory()?.setItem(key(line), "1");
      } catch {
        // The browser keeps nothing, so it's remembered until the app closes.
      }
    },
  };
}
