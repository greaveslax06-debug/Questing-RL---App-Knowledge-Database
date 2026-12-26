import type { StreakName } from "./types";

/** "1 week", "12 nights". */
export function streakLength(count: number, unit: StreakName["unit"]): string {
  return count === 1 ? `1 ${unit}` : `${count} ${unit}s`;
}
