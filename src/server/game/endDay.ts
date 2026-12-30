// End the day (docs/LOGOUT_RITUAL.md, MVP: End the Day). Pure rules.
//
// Ending a day records it once and locks nothing: logging still works afterward. An ended
// day can still be logged to for the 3 days after it (anotherDay.ts).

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

/** What takes back each kind of reward, with the same source and payout number. */
const TAKEN_BACK_BY: Record<string, string> = { QUEST: "QUEST_UNDONE", ACHIEVEMENT: "ACHIEVEMENT_TAKEN_BACK" };

export type XpEntry = { sourceType: string; sourceId: string; payout: number; amount: number };

/** The quest and achievement rewards among XP entries that no log edit has taken back since. */
export function standingRewards<E extends XpEntry>(entries: readonly E[], type: "QUEST" | "ACHIEVEMENT"): E[] {
  const key = (e: XpEntry) => `${e.sourceId}:${e.payout}`;
  const takenBack = new Set(entries.filter((e) => e.sourceType === TAKEN_BACK_BY[type]).map(key));
  return entries.filter((e) => e.sourceType === type && !takenBack.has(key(e)));
}

/**
 * What a day's XP entries add up to: the character XP earned (logs after corrections,
 * quests and achievements), the quests completed and the achievement unlocks that paid XP,
 * in the order given. A reward a log edit took back is left out; its two entries, dated to the
 * same day, add up to nothing.
 */
export function daySummary(entries: readonly XpEntry[]): {
  xpEarned: number;
  questIds: string[];
  unlockIds: string[];
} {
  return {
    xpEarned: entries.reduce((sum, e) => sum + e.amount, 0),
    questIds: standingRewards(entries, "QUEST").map((e) => e.sourceId),
    unlockIds: standingRewards(entries, "ACHIEVEMENT").map((e) => e.sourceId),
  };
}

// ---------------------------------------------------------------------------
// The day recap
// ---------------------------------------------------------------------------

/** Progress on one thing a quest asks for, as each log counted toward it. */
export type RecapQuest = { id: string; contributions: readonly { gameDate: GameDate; amountCounted: number }[] };

/**
 * The quests that moved forward on `gameDate` without being completed that day: how much
 * that day's logs added, and the progress they had reached by the end of it. In the
 * late-night window a quest can have moved again since, or even been completed, by a log
 * for the new day.
 */
export function questsMovedForward(
  quests: readonly RecapQuest[],
  params: { gameDate: GameDate; completedIds: readonly string[] },
): { id: string; movedBy: number; progress: number }[] {
  const completed = new Set(params.completedIds);
  const sum = (amounts: readonly { amountCounted: number }[]) => amounts.reduce((total, c) => total + c.amountCounted, 0);
  return quests
    .filter((q) => !completed.has(q.id))
    .map((q) => ({
      id: q.id,
      movedBy: sum(q.contributions.filter((c) => c.gameDate === params.gameDate)),
      progress: sum(q.contributions.filter((c) => c.gameDate <= params.gameDate)),
    }))
    .filter((q) => q.movedBy > 0);
}

/**
 * The achievements earned on a day, in the order given. One that paid XP has an XP entry
 * dated to the day (`paidIds`). A level achievement pays none, so it belongs to the day of
 * the event that earned it: everything one event saves carries the same instant, and
 * `eventTimes` are the instants of the day's logs and completed quests. An achievement
 * earned by an older day's entry stays with that day, like its XP.
 */
export function achievementsEarnedOn<U extends { id: string; unlockedAt: Date; xpReward: number }>(
  unlocks: readonly U[],
  day: { paidIds: readonly string[]; eventTimes: readonly Date[] },
): U[] {
  const paid = new Set(day.paidIds);
  const times = new Set(day.eventTimes.map((t) => t.getTime()));
  for (const u of unlocks) if (paid.has(u.id)) times.add(u.unlockedAt.getTime());
  return unlocks.filter((u) => paid.has(u.id) || (u.xpReward === 0 && times.has(u.unlockedAt.getTime())));
}
