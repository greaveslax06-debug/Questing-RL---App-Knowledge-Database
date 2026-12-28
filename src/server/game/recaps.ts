// The recaps at Levels 10 and 20 (docs/LEVEL_UNLOCKS.md, Level Recaps; R10.2 of
// docs/IMPLEMENTATION_SPEC.md). Each covers everything since the recap before it.

import { RECAP_RULES } from "./config";
import type { GameDate } from "./gameDay";
import type { DayResult } from "./streaks";

/**
 * The level whose recap to save now, or null. Someone already past several gets one, for the
 * highest, that covers everything so far (decided 12/28/2026).
 */
export function recapDue(level: number, saved: readonly number[]): number | null {
  const highest = RECAP_RULES.levels.findLast((from) => level >= from);
  return highest === undefined || saved.includes(highest) ? null : highest;
}

const MINUTES_PER: Record<string, number> = { MINUTES: 1, HOURS: 60 };

/** Minutes in all. Only activities counted in minutes or hours have a time. */
export function minutesLogged(logs: readonly { amount: number; unit: string }[]): number {
  return logs.reduce((sum, l) => sum + l.amount * (MINUTES_PER[l.unit] ?? 0), 0);
}

/**
 * The longest the streak was from `from` on, or ever without one. A streak already running then
 * counts in full. Pass every judged day, oldest first.
 */
export function longestStreak(days: readonly { gameDate: GameDate; result: DayResult }[], from: GameDate | null): number {
  let count = 0;
  let longest = 0;
  for (const { gameDate, result } of days) {
    if (result === "MARKED") count += 1;
    if (result === "MISSED") count = 0;
    longest = from !== null && gameDate < from ? count : Math.max(longest, count);
  }
  return longest;
}

/** The skills that earned the most mastery XP, best first. Pass only skills in a slot. */
export function topSkills<T extends { name: string; earned: number }>(skills: readonly T[]): T[] {
  return skills
    .filter((s) => s.earned > 0)
    .sort((a, b) => b.earned - a.earned || (a.name < b.name ? -1 : 1))
    .slice(0, RECAP_RULES.topSkills);
}
