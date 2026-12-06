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

/** The game date `days` after `date` (negative goes back). Calendar math, no time zone. */
export function shiftGameDate(date: GameDate, days: number): GameDate {
  const match = GAME_DATE_PATTERN.exec(date);
  if (!match) throw new Error(`Invalid game date: ${date}`);
  return formatDate(addDays({ year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) }, days));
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
