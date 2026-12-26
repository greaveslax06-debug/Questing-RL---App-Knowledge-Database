// The morning sleep check-in (docs/SLEEP_SYSTEM.md). Pure rules. Its buff, Well Rested, is in
// game/effects.ts.

import { SLEEP_CHECK_IN, type SleepRating } from "./config";
import { dateClosesAt, dayStateAt, shiftGameDate, type DayClock } from "./gameDay";

/**
 * Whether the day's check-in can be made at `now`: from 3:00 AM, when the day before closes, to
 * midnight. A player who moved west and is waiting for their date to come round waits for its
 * 3:00 AM too.
 */
export function isCheckInOpen(now: Date, clock: DayClock): boolean {
  const { gameDate } = dayStateAt(now, clock);
  return now >= dateClosesAt(shiftGameDate(gameDate, -1), clock.timeZone);
}

/** The Sleep mastery XP a rating gives. No buff, debuff or limit changes it. */
export function checkInMasteryXp(rating: SleepRating): number {
  return SLEEP_CHECK_IN.masteryXp[rating];
}

/**
 * The rating that counted at a moment, or null before the first. A changed rating counts only
 * from then on, so a log made earlier keeps the buff it had, even if it's worked out again.
 */
export function ratingAt(changes: readonly { rating: SleepRating; ratedAt: Date }[], at: Date): SleepRating | null {
  let current: { rating: SleepRating; ratedAt: Date } | null = null;
  for (const change of changes) {
    if (change.ratedAt <= at && (current === null || change.ratedAt >= current.ratedAt)) current = change;
  }
  return current?.rating ?? null;
}
