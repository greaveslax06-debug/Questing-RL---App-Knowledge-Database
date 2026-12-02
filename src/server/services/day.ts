import "server-only";
import { gameDayAt, type DaySchedule, type GameDate } from "@/server/game/gameDay";

// The player's game day, worked out from their stored day settings
// (docs/DAYS_AND_TIME_ZONES.md). Never the server's local time.

export type DaySettingsRow = {
  timeZone: string;
  bedtime: string;
  wakeTime: string;
  pendingTimeZone: string | null;
  pendingBedtime: string | null;
  pendingWakeTime: string | null;
  pendingEffectiveAt: Date | null;
};

export const DAY_SETTINGS_SELECT = {
  timeZone: true,
  bedtime: true,
  wakeTime: true,
  pendingTimeZone: true,
  pendingBedtime: true,
  pendingWakeTime: true,
  pendingEffectiveAt: true,
} as const;

export function daySchedule(c: DaySettingsRow): DaySchedule {
  return {
    current: { timeZone: c.timeZone, bedtime: c.bedtime, wakeTime: c.wakeTime },
    pending:
      c.pendingEffectiveAt && c.pendingTimeZone
        ? {
            settings: { timeZone: c.pendingTimeZone, bedtime: c.pendingBedtime, wakeTime: c.pendingWakeTime },
            effectiveAt: c.pendingEffectiveAt,
          }
        : null,
  };
}

/** The player's current game date, "YYYY-MM-DD". */
export function currentGameDate(c: DaySettingsRow, now: Date): GameDate {
  return gameDayAt(now, daySchedule(c)).gameDate;
}

/** A game date as stored in a @db.Date column. */
export function gameDateToDb(gameDate: GameDate): Date {
  return new Date(`${gameDate}T00:00:00.000Z`);
}

/** A @db.Date column value back to "YYYY-MM-DD". */
export function gameDateFromDb(date: Date): GameDate {
  return date.toISOString().slice(0, 10);
}
