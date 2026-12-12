import "server-only";
import { dayStateAt, type DayClock, type DayState, type GameDate } from "@/server/game/gameDay";
import { missedDayEntryDates } from "@/server/game/missedDays";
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

/**
 * The days the player can fill in through Missed Day Entry at `now`, newest first. The
 * server always works this list out itself; nothing the client sends can add to it.
 */
export async function fillableDates(
  db: Pick<Tx, "character" | "endedDay" | "filledDay" | "passedOverDate">,
  characterId: string,
  now: Date,
): Promise<GameDate[]> {
  const [character, ended, filled, passedOver] = await Promise.all([
    db.character.findUniqueOrThrow({ where: { id: characterId }, select: { ...DAY_CLOCK_SELECT, firstGameDate: true } }),
    db.endedDay.findMany({ where: { characterId }, select: { gameDate: true } }),
    db.filledDay.findMany({ where: { characterId }, select: { gameDate: true } }),
    db.passedOverDate.findMany({ where: { characterId }, select: { gameDate: true } }),
  ]);
  const dates = (rows: { gameDate: Date }[]) => rows.map((r) => gameDateFromDb(r.gameDate));
  return missedDayEntryDates({
    now,
    clock: dayClock(character),
    createdOn: gameDateFromDb(character.firstGameDate),
    endedDates: dates(ended),
    filledDates: dates(filled),
    passedOverDates: dates(passedOver),
  });
}
