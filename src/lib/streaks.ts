import type { GameEvent, StreakName, StreakView } from "./types";

/** "1 week", "12 nights". */
export function streakLength(count: number, unit: StreakName["unit"]): string {
  return count === 1 ? `1 ${unit}` : `${count} ${unit}s`;
}

/**
 * Grace news with the streak's numbers as they are now. News can wait behind the question about
 * yesterday, and judging yesterday changes the count it was sent with.
 */
export function withCurrentStreaks(events: readonly GameEvent[], streaks: readonly StreakView[]): GameEvent[] {
  return events.map((e) => {
    if (e.type !== "STREAK_GRACE_USED" && e.type !== "STREAK_GRACE_EARNED") return e;
    const now = streaks.find((s) => s.name === e.streak.name);
    if (!now || now.message === null) return e;
    return { ...e, count: now.count, graceHeld: now.graceHeld, message: now.message };
  });
}
