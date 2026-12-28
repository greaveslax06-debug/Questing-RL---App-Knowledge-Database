import "server-only";
import { createHash } from "node:crypto";
import { dayStateAt, type DayClock, type DayState, type GameDate } from "@/server/game/gameDay";
import { missedDayEntryDates } from "@/server/game/missedDays";
import { yesterdayToAskAbout, yesterdayToFinish, type YesterdayToFinish } from "@/server/game/finishYesterday";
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
 * The id the app sends back to pick a past day, so it never sends a date (EX-BACKFILL-003). It
 * only ever matches a day the server has worked out itself, so an id for any other day is
 * refused. It still means the same day if midnight passes while the page is open.
 */
export function pastDayId(use: "missed-day" | "yesterday", characterId: string, gameDate: GameDate): string {
  return createHash("sha256").update(`${use}:${characterId}:${gameDate}`).digest("hex").slice(0, 32);
}

const DATE = { select: { gameDate: true } } as const;

export type PastDays = {
  /** The day that can still be finished, or null. Elite quests on their last day wait for it. */
  toFinish: YesterdayToFinish | null;
  /** That day while its question is unanswered, or null. Streak news and stale quests wait for it. */
  askAbout: GameDate | null;
  /** The days the player can fill in through Missed Day Entry, newest first. */
  fillable: GameDate[];
};

/**
 * What the player can still do about the days before today, at `now`. The server always works
 * this out itself; nothing the client sends can add to it. One query, as most requests need it.
 */
export async function pastDays(db: Pick<Tx, "character">, characterId: string, now: Date): Promise<PastDays> {
  const character = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    select: {
      ...DAY_CLOCK_SELECT,
      firstGameDate: true,
      endedDays: DATE,
      filledDays: DATE,
      passedOver: DATE,
      lateLogouts: true,
    },
  });
  const dates = (rows: readonly { gameDate: Date }[]) => rows.map((r) => gameDateFromDb(r.gameDate));
  const records = {
    now,
    clock: dayClock(character),
    createdOn: gameDateFromDb(character.firstGameDate),
    endedDates: dates(character.endedDays),
    filledDates: dates(character.filledDays),
    passedOverDates: dates(character.passedOver),
    finishedDates: dates(character.lateLogouts.filter((l) => l.finishedAt !== null)),
  };
  const toFinish = yesterdayToFinish(records);
  return {
    toFinish,
    askAbout: yesterdayToAskAbout(toFinish, dates(character.lateLogouts.filter((l) => l.skippedAt !== null))),
    fillable: missedDayEntryDates({ ...records, toFinish: toFinish?.gameDate ?? null }),
  };
}
