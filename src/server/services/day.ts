import "server-only";
import { dayStateAt, type DayClock, type DayState, type GameDate } from "@/server/game/gameDay";
import type { Tx } from "@/server/services/tx";

// The player's game day, worked out from their stored time zone and floor date
// (docs/DAYS_AND_TIME_ZONES.md). Never the server's local time.

export type DayClockRow = { timeZone: string; floorDate: Date };

export const DAY_CLOCK_SELECT = { timeZone: true, floorDate: true } as const;

export function dayClock(c: DayClockRow): DayClock {
  return { timeZone: c.timeZone, floorDate: gameDateFromDb(c.floorDate) };
}

/** Today's game date, the late-night window and the closed dates, at `now`. */
export function dayState(c: DayClockRow, now: Date): DayState {
  return dayStateAt(now, dayClock(c));
}

/** A game date as stored in a @db.Date column. */
export function gameDateToDb(gameDate: GameDate): Date {
  return new Date(`${gameDate}T00:00:00.000Z`);
}

/** A @db.Date column value back to "YYYY-MM-DD". */
export function gameDateFromDb(date: Date): GameDate {
  return date.toISOString().slice(0, 10);
}

/** Dates from `from` to `to` that a time zone change skipped: neither marked nor missed. */
export async function passedOverDates(
  db: Pick<Tx, "passedOverDate">,
  characterId: string,
  from: GameDate,
  to: GameDate,
): Promise<GameDate[]> {
  const rows = await db.passedOverDate.findMany({
    where: { characterId, gameDate: { gte: gameDateToDb(from), lte: gameDateToDb(to) } },
    select: { gameDate: true },
  });
  return rows.map((r) => gameDateFromDb(r.gameDate));
}

/** Whether the player has ended `gameDate` with End the day. */
export async function isDayEnded(db: Pick<Tx, "endedDay">, characterId: string, gameDate: GameDate): Promise<boolean> {
  const row = await db.endedDay.findUnique({
    where: { characterId_gameDate: { characterId, gameDate: gameDateToDb(gameDate) } },
    select: { gameDate: true },
  });
  return row !== null;
}
