// Logging for another day (docs/LOGOUT_RITUAL.md, Logging for Another Day). Pure rules: no
// database, no clock.
//
// The log form lists the 3 days before today, and a log added to one gets that day's date and
// limits. It counts toward the quests that were active when the activity was done. The app
// never sends a date: the server makes the list and only takes a day on it.
//
// In the morning the app asks about yesterday when nothing was logged on it. Until that's
// answered, yesterday isn't judged for streaks (`judgeThrough`).

import { ANOTHER_DAY } from "./config";
import { calendarDateIn, dateEndsAt, dayStateAt, previousGameDate, shiftGameDate, type DayClock, type GameDate } from "./gameDay";

type Days = {
  now: Date;
  clock: DayClock;
  /** The character's first game date. */
  createdOn: GameDate;
  /** Dates a time zone change skipped. */
  passedOverDates: Iterable<GameDate>;
};

/**
 * The days before today that can be logged to, newest first (TC-DAY-005). A day the player ended is
 * one of them, and so is the day that just ended while its late-night window is open.
 */
export function otherDays({ now, clock, createdOn, passedOverDates }: Days): GameDate[] {
  const { gameDate: today } = dayStateAt(now, clock);
  const passedOver = new Set(passedOverDates);
  return Array.from({ length: ANOTHER_DAY.daysBefore }, (_, i) => shiftGameDate(today, -1 - i)).filter(
    (date) => date >= shiftGameDate(createdOn, 0) && !passedOver.has(date),
  );
}

/**
 * Yesterday, from the end of its late-night window until midnight, or null. An Elite quest whose
 * last day it was waits this long (`isEliteTimeUp`). It's the last date the player had before
 * today, so never one a time zone change skipped.
 */
export function closedYesterday({ now, clock, createdOn, passedOverDates }: Days): GameDate | null {
  const { gameDate: today, lateNightDate } = dayStateAt(now, clock);
  if (lateNightDate !== null) return null;
  const yesterday = previousGameDate(today, [...passedOverDates]);
  return yesterday < shiftGameDate(createdOn, 0) ? null : yesterday;
}

/**
 * The day the app asks about before anything else, or null: yesterday, when nothing was logged on
 * it (TC-DAY-004). A sleep check-in isn't a log. It isn't asked again after an answer, or about a
 * day the player ended themself, since End the day already asked what else they did.
 */
export function yesterdayToAskAbout(
  yesterday: GameDate | null,
  day: { hasLogs: boolean; ended: boolean; answered: boolean },
): GameDate | null {
  return day.hasLogs || day.ended || day.answered ? null : yesterday;
}

/**
 * The time a log added to an earlier day starts at: the last moment of that day, so it comes after
 * every quest picked then (TC-DAY-002). Pass the picks of the quests it could count toward;
 * those picked later are ignored.
 *
 * A time zone change can put that day's last moment before one of its picks, or later than now.
 * Then it's just after the latest pick, and never later than now.
 */
export function endOfPastDay(params: {
  gameDate: GameDate;
  now: Date;
  clock: DayClock;
  picks: readonly { pickedAt: Date; pickedOn: GameDate }[];
}): Date {
  const { gameDate, now, clock } = params;
  const afterPicks = params.picks.filter((p) => p.pickedOn <= gameDate).map((p) => p.pickedAt.getTime() + 1);
  const lastMoment = dateEndsAt(gameDate, clock.timeZone).getTime() - 1;
  return new Date(Math.min(now.getTime(), Math.max(lastMoment, ...afterPicks)));
}

/**
 * Why a log for an earlier day can't have been done at `doneAt`, or null when it can: the time has
 * to be on that day, and to have passed (EX-BACKFILL-003).
 */
export function pastTimeProblem(params: {
  doneAt: Date;
  gameDate: GameDate;
  now: Date;
  clock: DayClock;
}): "IN_FUTURE" | "OTHER_DAY" | null {
  const { doneAt, gameDate, now, clock } = params;
  if (calendarDateIn(doneAt, clock.timeZone) !== gameDate) return "OTHER_DAY";
  return doneAt > now ? "IN_FUTURE" : null;
}

/**
 * Whether a log was added to a day older than yesterday. Those earn no buffs or debuffs and aren't
 * changed by any, while yesterday's are treated as if logged on time (docs/BUFFS_DEBUFFS.md).
 */
export function addedToOlderDay(
  log: { gameDate: GameDate; loggedAt: Date },
  timeZone: string,
  passedOver: readonly GameDate[],
): boolean {
  return log.gameDate < previousGameDate(calendarDateIn(log.loggedAt, timeZone), passedOver);
}

/** When a log added to an earlier day can't be changed any more: 2 hours after it was saved. */
export function changeableUntil(loggedAt: Date): Date {
  return new Date(loggedAt.getTime() + ANOTHER_DAY.changeableMinutes * 60_000);
}
