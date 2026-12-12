// End the day (docs/LOGOUT_RITUAL.md, MVP: End the Day). Pure rules.
//
// Ending a day records it once and locks nothing: logging still works afterward. An ended
// day can't be filled in with Missed Day Entry (missedDays.ts).

import { dayStateAt, type DayClock, type GameDate, type LateNightAnswer } from "./gameDay";

export type EndDayResult =
  | { ok: true; gameDate: GameDate }
  /** In the late-night window with no answer: ask about `askAbout`. */
  | { ok: false; reason: "LATE_NIGHT_ANSWER_NEEDED"; askAbout: GameDate }
  /** Yes to the day that just ended, but its window is over. */
  | { ok: false; reason: "DAY_CLOSED" };

/**
 * The game date End the day ends at `now`. In the late-night window, yes means the day
 * that just ended and no means today. A log made just after the window ignores a yes and
 * counts for today, but ending the day doesn't: it would end a day that has barely begun.
 */
export function dayToEnd(now: Date, clock: DayClock, answer: LateNightAnswer | null): EndDayResult {
  const { gameDate, lateNightDate } = dayStateAt(now, clock);
  if (lateNightDate === null) return answer === "YES" ? { ok: false, reason: "DAY_CLOSED" } : { ok: true, gameDate };
  if (answer === null) return { ok: false, reason: "LATE_NIGHT_ANSWER_NEEDED", askAbout: lateNightDate };
  return { ok: true, gameDate: answer === "YES" ? lateNightDate : gameDate };
}

/**
 * What a day's XP entries add up to: the character XP earned (logs after corrections,
 * quests and achievements) and the quests completed, in the order given.
 */
export function daySummary(entries: readonly { sourceType: string; sourceId: string; amount: number }[]): {
  xpEarned: number;
  questIds: string[];
} {
  return {
    xpEarned: entries.reduce((sum, e) => sum + e.amount, 0),
    questIds: entries.filter((e) => e.sourceType === "QUEST").map((e) => e.sourceId),
  };
}
