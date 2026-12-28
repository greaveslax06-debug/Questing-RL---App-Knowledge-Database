// Finishing yesterday's logout (docs/LOGOUT_RITUAL.md, Phase A and Rules for Finishing
// Yesterday's Logout). Pure rules: no database, no clock.
//
// A day the player didn't end with End the day is ended for them when it closes, at 3:00 AM.
// Until midnight they can still finish it, once, even if they never opened the app on it. The
// app asks about it before anything else that day. Skip puts the question away and leaves the
// day open to finish.
//
// What waits while yesterday can be finished is with its own rules: an Elite quest on its last
// day (`isEliteTimeUp`), streak judging (`judgeThrough`) and Missed Day Entry's list
// (`missedDayEntryDates`).

import { calendarDateIn, dateEndsAt, dayStateAt, previousGameDate, shiftGameDate, type DayClock, type GameDate } from "./gameDay";

export type YesterdayToFinish = {
  gameDate: GameDate;
  /** Midnight at the end of today. A later time zone change can move it. */
  until: Date;
};

/**
 * The day the player can finish at `now`, or null. It's the last date they had before today, so
 * a date a time zone change skipped is never the one (EX-BACKFILL-002). Nothing can be finished
 * in the late-night window: the day that just ended is still open, and the one before it is over.
 */
export function yesterdayToFinish(params: {
  now: Date;
  clock: DayClock;
  /** The character's first game date. */
  createdOn: GameDate;
  /** Days ended with End the day. */
  endedDates: Iterable<GameDate>;
  /** Days already finished this way. A skipped question doesn't count (EX-BACKFILL-001). */
  finishedDates: Iterable<GameDate>;
  /** Days already filled in through Missed Day Entry. */
  filledDates: Iterable<GameDate>;
  /** Dates a time zone change skipped. */
  passedOverDates: Iterable<GameDate>;
}): YesterdayToFinish | null {
  const { now, clock } = params;
  const { gameDate: today, lateNightDate } = dayStateAt(now, clock);
  if (lateNightDate !== null) return null;

  const gameDate = previousGameDate(today, [...params.passedOverDates]);
  if (gameDate < shiftGameDate(params.createdOn, 0)) return null;
  const over = new Set([...params.endedDates, ...params.finishedDates, ...params.filledDates]);
  return over.has(gameDate) ? null : { gameDate, until: dateEndsAt(today, clock.timeZone) };
}

/**
 * The day the app asks about before anything else, or null: the one that can be finished, unless
 * the player skipped its question. Streak news waits for the answer (`judgeThrough`).
 */
export function yesterdayToAskAbout(
  toFinish: Pick<YesterdayToFinish, "gameDate"> | null,
  skippedDates: Iterable<GameDate>,
): GameDate | null {
  return toFinish === null || new Set(skippedDates).has(toFinish.gameDate) ? null : toFinish.gameDate;
}

/**
 * The time an activity added to `yesterday` starts at: the last moment of that day, so it comes
 * after every quest picked then (TC-FINISH-004, EX-BACKFILL-008). Pass the picks of the quests it
 * could count toward; those picked today are ignored.
 *
 * A time zone change can put that day's last moment before one of its picks, or later than now.
 * Then it's just after the latest pick, and never later than now.
 */
export function endOfYesterday(params: {
  yesterday: GameDate;
  now: Date;
  clock: DayClock;
  picks: readonly { pickedAt: Date; pickedOn: GameDate }[];
}): Date {
  const { yesterday, now, clock } = params;
  const afterPicks = params.picks.filter((p) => p.pickedOn <= yesterday).map((p) => p.pickedAt.getTime() + 1);
  const lastMoment = dateEndsAt(yesterday, clock.timeZone).getTime() - 1;
  return new Date(Math.min(now.getTime(), Math.max(lastMoment, ...afterPicks)));
}

/**
 * Why an activity added to `yesterday` can't have been done at `doneAt`, or null when it can: the
 * time has to be on that day, and to have passed (EX-BACKFILL-003).
 */
export function addedTimeProblem(params: {
  doneAt: Date;
  yesterday: GameDate;
  now: Date;
  clock: DayClock;
}): "IN_FUTURE" | "OTHER_DAY" | null {
  const { doneAt, yesterday, now, clock } = params;
  if (calendarDateIn(doneAt, clock.timeZone) !== yesterday) return "OTHER_DAY";
  return doneAt > now ? "IN_FUTURE" : null;
}
