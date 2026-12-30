// The player's game day (docs/DAYS_AND_TIME_ZONES.md). Pure rules: no database, no clock.
//
// A day runs from midnight to midnight in the player's time zone, and its game date is its
// calendar date. From midnight to 3:00 AM (the late-night window) a log can count for the
// day that just ended; that day closes when the window ends. The time zone comes from the
// player's device and a change applies straight away. Game dates never go backward: after
// a change the player stays on their date until it comes round in the new zone, and a date
// the change skips is passed over. The sleep schedule doesn't move the day.

import { TZDate } from "@date-fns/tz";
import { GAME_DAY, LOGGING } from "./config";

/** "YYYY-MM-DD" */
export type GameDate = string;

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

type CalendarDate = { year: number; month: number; day: number }; // month is 0-11

function addDays(date: CalendarDate, days: number): CalendarDate {
  const d = new Date(Date.UTC(date.year, date.month, date.day + days));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
}

function formatDate(date: CalendarDate): GameDate {
  const mm = String(date.month + 1).padStart(2, "0");
  const dd = String(date.day).padStart(2, "0");
  return `${date.year}-${mm}-${dd}`;
}

function compareDates(a: GameDate, b: GameDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

const GAME_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseGameDate(date: GameDate): CalendarDate {
  const match = GAME_DATE_PATTERN.exec(date);
  if (!match) throw new Error(`Invalid game date: ${date}`);
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
}

/** The game date `days` after `date` (negative goes back). Calendar math, no time zone. */
export function shiftGameDate(date: GameDate, days: number): GameDate {
  return formatDate(addDays(parseGameDate(date), days));
}

/** Days from `from` to `to` (negative when `to` is earlier). Calendar math, no time zone. */
export function daysBetween(from: GameDate, to: GameDate): number {
  const a = parseGameDate(from);
  const b = parseGameDate(to);
  return Math.round((Date.UTC(b.year, b.month, b.day) - Date.UTC(a.year, a.month, a.day)) / DAY_MS);
}

/** The Monday of the week `date` is in. A week runs Monday to Sunday. */
export function weekStartOf(date: GameDate): GameDate {
  const { year, month, day } = parseGameDate(date);
  const weekday = new Date(Date.UTC(year, month, day)).getUTCDay(); // 0 is Sunday
  return shiftGameDate(date, -((weekday + 6) % 7));
}

/** The player's game date before `date`, skipping any date a time zone change passed over. */
export function previousGameDate(date: GameDate, passedOver: readonly GameDate[]): GameDate {
  let previous = shiftGameDate(date, -1);
  while (passedOver.includes(previous)) previous = shiftGameDate(previous, -1);
  return previous;
}

/** The player's game date after `date`, skipping any date a time zone change passed over. */
export function nextGameDate(date: GameDate, passedOver: readonly GameDate[]): GameDate {
  let next = shiftGameDate(date, 1);
  while (passedOver.includes(next)) next = shiftGameDate(next, 1);
  return next;
}

/** What the server needs to tell a player's game date. */
export type DayClock = {
  /** IANA name, e.g. "America/New_York" */
  timeZone: string;
  /**
   * The lowest game date the player can be on, or null for none. Set to the character's
   * first game date when it's created, and by `changeTimeZone`. Every date before it is
   * closed, so the late-night window never names one.
   */
  floorDate: GameDate | null;
};

export type DayState = {
  /** Today's game date. */
  gameDate: GameDate;
  /**
   * In the late-night window: the date the question names, the day that just ended.
   * Logs answered yes count for it, and its logs can still be changed. Otherwise null.
   */
  lateNightDate: GameDate | null;
  /** Every date up to and including this one is closed: ready to judge, no more logs. */
  closedThrough: GameDate;
};

/** The calendar date and minutes after local midnight at `instant` in `timeZone`. */
function localDateAndMinutes(instant: Date, timeZone: string): { date: GameDate; minutes: number } {
  const local = new TZDate(instant.getTime(), timeZone);
  return {
    date: formatDate({ year: local.getFullYear(), month: local.getMonth(), day: local.getDate() }),
    minutes: local.getHours() * 60 + local.getMinutes(),
  };
}

/** The calendar date at `instant` in `timeZone`. */
export function calendarDateIn(instant: Date, timeZone: string): GameDate {
  return localDateAndMinutes(instant, timeZone).date;
}

/**
 * Today's game date, the late-night window and the dates that are closed, at `now`.
 * The window is open from local midnight until `lateNightWindowMinutes` (3:00 AM), unless
 * the day it would name is before the floor date: a date the player never had, or one
 * that closed with a time zone change.
 */
export function dayStateAt(now: Date, clock: DayClock): DayState {
  const { date: calendarDate, minutes } = localDateAndMinutes(now, clock.timeZone);
  const floor = clock.floorDate;
  const gameDate = floor !== null && compareDates(floor, calendarDate) > 0 ? shiftGameDate(floor, 0) : calendarDate;
  const named = shiftGameDate(calendarDate, -1);
  const inWindow =
    minutes < GAME_DAY.lateNightWindowMinutes && (floor === null || compareDates(named, floor) >= 0);
  return {
    gameDate,
    lateNightDate: inWindow ? named : null,
    closedThrough: shiftGameDate(gameDate, inWindow ? -2 : -1),
  };
}

/** Whether `date` is closed at `now`: its late-night window is over. */
export function isDateClosed(date: GameDate, now: Date, clock: DayClock): boolean {
  return compareDates(date, dayStateAt(now, clock).closedThrough) <= 0;
}

/**
 * When `date` closes in `timeZone`: the end of the late-night window on the next calendar
 * date (3:00 AM). With no time zone change in between, `isDateClosed` turns true here.
 */
export function dateClosesAt(date: GameDate, timeZone: string): Date {
  return nextDayAt(date, GAME_DAY.lateNightWindowMinutes, timeZone);
}

/** When `date` ends in `timeZone`: midnight. "Rest of the day" effects end here. */
export function dateEndsAt(date: GameDate, timeZone: string): Date {
  return nextDayAt(date, 0, timeZone);
}

/** The instant `end` minutes into the calendar date after `date`. */
function nextDayAt(date: GameDate, end: number, timeZone: string): Date {
  return instantAt(shiftGameDate(date, 1), end, timeZone);
}

/** The instant a clock in `timeZone` shows `minutes` after midnight on a calendar date. */
function instantAt(date: GameDate, minutes: number, timeZone: string): Date {
  const { year, month, day } = parseGameDate(date);
  const local = new TZDate(year, month, day, Math.floor(minutes / 60), minutes % 60, timeZone);
  return new Date(local.getTime());
}

/** The player's answer to "It's late. Did this happen on Monday, December 7?" */
export type LateNightAnswer = "YES" | "NO";

export type LogDateResult =
  | { ok: true; gameDate: GameDate; lateNight: boolean }
  /** In the window with no answer: ask about `askAbout`. */
  | { ok: false; reason: "LATE_NIGHT_ANSWER_NEEDED"; askAbout: GameDate };

/**
 * The game date a log made at `now` counts for. In the late-night window, yes means the
 * day that just ended and no means today. Outside the window nothing is asked and any
 * answer is ignored, so a client can't reach an older day (EX-STREAK-003).
 */
export function logGameDate(now: Date, clock: DayClock, answer: LateNightAnswer | null): LogDateResult {
  const day = dayStateAt(now, clock);
  if (day.lateNightDate === null) return { ok: true, gameDate: day.gameDate, lateNight: false };
  if (answer === null) return { ok: false, reason: "LATE_NIGHT_ANSWER_NEEDED", askAbout: day.lateNightDate };
  return answer === "YES"
    ? { ok: true, gameDate: day.lateNightDate, lateNight: true }
    : { ok: true, gameDate: day.gameDate, lateNight: false };
}

export type DoneAtResult =
  | { ok: true; gameDate: GameDate; lateNight: boolean }
  | { ok: false; reason: "IN_FUTURE" | "DAY_NOT_OPEN" };

/**
 * The game date an activity done at `doneAt` counts for, when the player picks a time
 * (docs/DAYS_AND_TIME_ZONES.md, decided 12/25/2026). It can be any time today up to now, and
 * in the late-night window also any time in the day that just ended, which answers the
 * late-night question. Anything else is refused (EX-ACT-004). A player whose move west left
 * them on their date gets that date for the clock time it is there.
 */
export function doneAtGameDate(doneAt: Date, now: Date, clock: DayClock): DoneAtResult {
  if (doneAt > now) return { ok: false, reason: "IN_FUTURE" };
  const day = dayStateAt(now, clock);
  const date = calendarDateIn(doneAt, clock.timeZone);
  if (date === calendarDateIn(now, clock.timeZone)) return { ok: true, gameDate: day.gameDate, lateNight: false };
  if (date === day.lateNightDate) return { ok: true, gameDate: date, lateNight: true };
  return { ok: false, reason: "DAY_NOT_OPEN" };
}

/** When an open day starts, and what This morning and This afternoon mean on it. */
export type DayTimes = { startsAt: Date; morningAt: Date; afternoonAt: Date };

/** `gameDate` is today, or an earlier day the player can log to. */
export function dayTimes(gameDate: GameDate, now: Date, clock: DayClock): DayTimes {
  const isToday = gameDate === dayStateAt(now, clock).gameDate;
  const at = (minutes: number) =>
    instantAt(isToday ? calendarDateIn(now, clock.timeZone) : gameDate, minutes, clock.timeZone);
  return { startsAt: at(0), morningAt: at(LOGGING.morningMinutes), afternoonAt: at(LOGGING.afternoonMinutes) };
}

export type TimeZoneChange = {
  clock: DayClock;
  /** The game date right after the change. Never before the one right before it. */
  gameDate: GameDate;
  /** Dates the change skipped (a move far east), oldest first: neither marked nor missed. */
  passedOver: GameDate[];
};

/**
 * Moves the player to `timeZone` at `now` (it applies straight away, decided 12/07/2026).
 * Let P be the game date before the change:
 * - New calendar date P or earlier (a move west): the player stays on P until P comes
 *   round in the new zone.
 * - New calendar date P + 1 (a move east past midnight): P has ended, and the late-night
 *   window can still name it.
 * - Later: the dates in between are passed over, and P closes with them.
 * The day before P closes in every case, even mid-window, so a date that may already be
 * judged never reopens (decided 12/11/2026).
 */
export function changeTimeZone(now: Date, clock: DayClock, timeZone: string): TimeZoneChange {
  if (!isValidTimeZone(timeZone)) throw new Error(`Invalid time zone: ${timeZone}`);
  const before = dayStateAt(now, clock).gameDate;
  if (timeZone === clock.timeZone) return { clock, gameDate: before, passedOver: [] };

  const calendarDate = calendarDateIn(now, timeZone);
  const ahead = daysBetween(before, calendarDate);
  if (ahead <= 1) {
    return {
      clock: { timeZone, floorDate: before },
      gameDate: ahead <= 0 ? before : calendarDate,
      passedOver: [],
    };
  }
  const passedOver = Array.from({ length: ahead - 1 }, (_, i) => shiftGameDate(before, i + 1));
  return { clock: { timeZone, floorDate: calendarDate }, gameDate: calendarDate, passedOver };
}
