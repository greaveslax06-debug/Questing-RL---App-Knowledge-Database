// The player's game day (docs/DAYS_AND_TIME_ZONES.md).
//
// The day changes halfway through the sleep schedule (4:00 AM with no schedule), in
// the player's named time zone. The game date is the calendar date the day started on.
// A time zone or sleep schedule change takes effect at the next day change (it can be
// cancelled or replaced until then), at most one takes effect per game day, and a game day is never shorter than 20 hours: if the first day
// under the new settings would be shorter, it runs on to the following day change
// instead (decided 2026-12-02). Game dates always move forward.

import { TZDate } from "@date-fns/tz";
import { GAME_DAY } from "./config";

/** "YYYY-MM-DD" */
export type GameDate = string;

export type DaySettings = {
  /** IANA name, e.g. "America/New_York" */
  timeZone: string;
  /** "HH:mm" local time, or null for no sleep schedule */
  bedtime: string | null;
  /** "HH:mm" local time, or null for no sleep schedule */
  wakeTime: string | null;
};

export type DaySchedule = {
  current: DaySettings;
  /** A change waiting for the day change at `effectiveAt` (a day change under `current`). */
  pending: { settings: DaySettings; effectiveAt: Date } | null;
};

export type GameDay = {
  gameDate: GameDate;
  /** The day change that started this game day (UTC instant). */
  startsAt: Date;
  /** The next day change (UTC instant). */
  endsAt: Date;
};

const MINUTES_PER_DAY = 24 * 60;
const HOUR_MS = 60 * 60 * 1000;

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** "HH:mm" -> minutes after midnight, or null if malformed. */
export function parseTimeOfDay(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Minutes after local midnight when the day changes: halfway through the sleep
 * schedule, or 4:00 AM without one. Bed 23:00 and up 07:00 gives 03:00.
 */
export function dayChangeMinutes(settings: DaySettings): number {
  if (settings.bedtime === null || settings.wakeTime === null) {
    return GAME_DAY.defaultDayChangeMinutes;
  }
  const bed = parseTimeOfDay(settings.bedtime);
  const wake = parseTimeOfDay(settings.wakeTime);
  if (bed === null || wake === null) {
    throw new Error(`Invalid sleep schedule: ${settings.bedtime} to ${settings.wakeTime}`);
  }
  const sleepMinutes = (wake - bed + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  if (sleepMinutes === 0) {
    throw new Error("Bedtime and wake time can't be the same");
  }
  return (bed + Math.floor(sleepMinutes / 2)) % MINUTES_PER_DAY;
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
const DAY_MS = 24 * HOUR_MS;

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

/**
 * The instant the game day for `date` starts. A local time skipped by daylight saving
 * moves forward; a repeated one uses its first occurrence.
 */
function dayStart(date: CalendarDate, settings: DaySettings): Date {
  const minutes = dayChangeMinutes(settings);
  const local = new TZDate(
    date.year,
    date.month,
    date.day,
    Math.floor(minutes / 60),
    minutes % 60,
    settings.timeZone,
  );
  return new Date(local.getTime());
}

/** The game day containing `instant` under fixed settings. */
function dayContaining(instant: Date, settings: DaySettings): GameDay & { date: CalendarDate } {
  const local = new TZDate(instant.getTime(), settings.timeZone);
  let date: CalendarDate = { year: local.getFullYear(), month: local.getMonth(), day: local.getDate() };
  while (dayStart(date, settings) > instant) date = addDays(date, -1);
  while (dayStart(addDays(date, 1), settings) <= instant) date = addDays(date, 1);
  return {
    date,
    gameDate: formatDate(date),
    startsAt: dayStart(date, settings),
    endsAt: dayStart(addDays(date, 1), settings),
  };
}

/**
 * The game day at `now`.
 * `pendingSettled` is true once the first day under the pending settings is over, so
 * the caller can make the pending settings current.
 */
export function gameDayAt(now: Date, schedule: DaySchedule): GameDay & { pendingSettled: boolean } {
  const { current, pending } = schedule;
  if (!pending || now < pending.effectiveAt) {
    const { gameDate, startsAt, endsAt } = dayContaining(now, current);
    return { gameDate, startsAt, endsAt, pendingSettled: false };
  }

  // The first day under the new settings starts at effectiveAt and keeps the date the
  // old settings give it. It ends at the first new day change that is at least 20 hours
  // later and starts a later game date.
  const start = pending.effectiveAt;
  const firstDate = dayContaining(start, current).gameDate;
  const earliestEnd = new Date(start.getTime() + GAME_DAY.minDayHours * HOUR_MS);

  const next = dayContaining(earliestEnd, pending.settings);
  let end = next.startsAt;
  let nextDate = next.date;
  if (end < earliestEnd) {
    end = next.endsAt;
    nextDate = addDays(next.date, 1);
  }
  while (compareDates(formatDate(nextDate), firstDate) <= 0) {
    nextDate = addDays(nextDate, 1);
    end = dayStart(nextDate, pending.settings);
  }

  if (now < end) {
    return { gameDate: firstDate, startsAt: start, endsAt: end, pendingSettled: false };
  }
  const { gameDate, startsAt, endsAt } = dayContaining(now, pending.settings);
  return { gameDate, startsAt, endsAt, pendingSettled: true };
}

/** Shorthand for the game date at `now`. */
export function gameDateAt(now: Date, schedule: DaySchedule): GameDate {
  return gameDayAt(now, schedule).gameDate;
}

export function sameDaySettings(a: DaySettings, b: DaySettings): boolean {
  return a.timeZone === b.timeZone && a.bedtime === b.bedtime && a.wakeTime === b.wakeTime;
}

/** Where a pending change stands at `now`. */
export type PendingState = "NONE" | "WAITING" | "TOOK_EFFECT_TODAY";

export function pendingState(now: Date, schedule: DaySchedule): PendingState {
  if (!schedule.pending) return "NONE";
  if (now < schedule.pending.effectiveAt) return "WAITING";
  // A settled change is about to be made current; until then it behaves like none.
  return gameDayAt(now, schedule).pendingSettled ? "NONE" : "TOOK_EFFECT_TODAY";
}

export type SettingsChangePlan =
  /** Save `newSettings` to wait for `effectiveAt`; `replaces` if a waiting change is overwritten. */
  | { action: "SCHEDULE"; effectiveAt: Date; replaces: boolean }
  /** The player chose their current settings again while a change waits: drop the waiting one. */
  | { action: "CANCEL" }
  | { action: "NOTHING_CHANGED" }
  | { action: "REFUSE"; reason: "INVALID_SETTINGS" | "CHANGED_TODAY" };

/**
 * What saving a time zone or sleep schedule does (DAYS_AND_TIME_ZONES, decided
 * 12/03/2026, and the 12/05/2026 daily-limit decision). The change waits for the next
 * day change; while it waits it can be replaced or cancelled at no cost. Only a change
 * that takes effect counts toward the once-per-day limit: on the game day a change takes
 * effect, no new change can be made (TC-STREAK-010, EX-STREAK-002, EX-STREAK-006).
 * Saving the settings that would apply anyway changes nothing.
 */
export function planSettingsChange(now: Date, schedule: DaySchedule, newSettings: DaySettings): SettingsChangePlan {
  if (!isValidTimeZone(newSettings.timeZone)) return { action: "REFUSE", reason: "INVALID_SETTINGS" };
  try {
    dayChangeMinutes(newSettings);
  } catch {
    return { action: "REFUSE", reason: "INVALID_SETTINGS" };
  }

  const state = pendingState(now, schedule);
  const upcoming = state === "NONE" ? schedule.current : schedule.pending!.settings;
  if (sameDaySettings(upcoming, newSettings)) return { action: "NOTHING_CHANGED" };
  if (state === "TOOK_EFFECT_TODAY") return { action: "REFUSE", reason: "CHANGED_TODAY" };
  if (state === "WAITING" && sameDaySettings(schedule.current, newSettings)) return { action: "CANCEL" };
  return { action: "SCHEDULE", effectiveAt: gameDayAt(now, schedule).endsAt, replaces: state === "WAITING" };
}

export type CancelSettingsResult = { ok: true } | { ok: false; reason: "NO_WAITING_CHANGE" | "ALREADY_TOOK_EFFECT" };

/** Cancelling a waiting change keeps the current settings. One that took effect stays. */
export function cancelSettingsChange(now: Date, schedule: DaySchedule): CancelSettingsResult {
  const state = pendingState(now, schedule);
  if (state === "WAITING") return { ok: true };
  return { ok: false, reason: state === "TOOK_EFFECT_TODAY" ? "ALREADY_TOOK_EFFECT" : "NO_WAITING_CHANGE" };
}

// ---------------------------------------------------------------------------------------
// Midnight days (Round 4, DAYS_AND_TIME_ZONES v0.4 and STREAK_SYSTEM v0.3).
//
// Built in R4.1 as pure rules; the app switches to them in R4.2 and keeps the rules above
// until then. A day runs from midnight to midnight in the player's time zone, and its
// game date is its calendar date. From midnight to 3:00 AM (the late-night window) a log
// can count for the day that just ended; that day closes when the window ends. Game dates
// never go backward: after a time zone change the player stays on their date until it
// comes round in the new zone, and a date the change skips is passed over.
// ---------------------------------------------------------------------------------------

/** What the server needs to tell a player's game date under midnight days. */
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
  const next = addDays(parseGameDate(date), 1);
  const end = GAME_DAY.lateNightWindowMinutes;
  const local = new TZDate(next.year, next.month, next.day, Math.floor(end / 60), end % 60, timeZone);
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
