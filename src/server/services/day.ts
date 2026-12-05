import "server-only";
import type { Prisma } from "@prisma/client";
import { gameDayAt, pendingState, type DaySchedule, type GameDate } from "@/server/game/gameDay";
import type { DayView } from "@/lib/types";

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

/**
 * The "Your day" view: the settings in effect now, a change still waiting (which can be
 * replaced or cancelled), or, on the game day a change took effect, when the next change
 * is allowed.
 */
export function dayView(c: DaySettingsRow, now: Date): DayView {
  const schedule = daySchedule(c);
  const state = pendingState(now, schedule);
  const pendingValues = {
    timeZone: c.pendingTimeZone ?? c.timeZone,
    bedtime: c.pendingBedtime ?? c.bedtime,
    wakeTime: c.pendingWakeTime ?? c.wakeTime,
  };
  const inEffect = state === "TOOK_EFFECT_TODAY" ? pendingValues : { timeZone: c.timeZone, bedtime: c.bedtime, wakeTime: c.wakeTime };
  return {
    ...inEffect,
    pending:
      state === "WAITING" && c.pendingEffectiveAt
        ? { ...pendingValues, effectiveAt: c.pendingEffectiveAt.toISOString() }
        : null,
    changeLockedUntil: state === "TOOK_EFFECT_TODAY" ? gameDayAt(now, schedule).endsAt.toISOString() : null,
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

const NO_PENDING = {
  pendingTimeZone: null,
  pendingBedtime: null,
  pendingWakeTime: null,
  pendingEffectiveAt: null,
} as const;

/**
 * Makes a pending time zone or sleep schedule change current once its first day is
 * over. Worked out on the next request; no timed job. The game day is the same either
 * way (gameDayAt already applies the pending settings), so this is housekeeping that
 * lets the next change be scheduled. Safe to run twice: it only writes while the stored
 * pending change is the one it read.
 */
export async function settlePendingSettings<C extends DaySettingsRow & { id: string }>(
  db: Pick<Prisma.TransactionClient, "character">,
  character: C,
  now: Date,
): Promise<C> {
  const schedule = daySchedule(character);
  if (!schedule.pending || !gameDayAt(now, schedule).pendingSettled) return character;
  const promoted = {
    timeZone: schedule.pending.settings.timeZone,
    bedtime: character.pendingBedtime ?? character.bedtime,
    wakeTime: character.pendingWakeTime ?? character.wakeTime,
    ...NO_PENDING,
  };
  await db.character.updateMany({
    where: { id: character.id, pendingEffectiveAt: character.pendingEffectiveAt },
    data: promoted,
  });
  return { ...character, ...promoted };
}
