import "server-only";
import { createHash } from "node:crypto";
import { dayStateAt, shiftGameDate, type DayClock, type DayState, type GameDate } from "@/server/game/gameDay";
import { closedYesterday, otherDays, yesterdayToAskAbout } from "@/server/game/anotherDay";
import type { JourneyDays } from "@/server/game/journey";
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
 * The id the app sends back to pick an earlier day, so it never sends a date (EX-BACKFILL-003). It
 * only ever matches a day the server has worked out itself, so an id for any other day is
 * refused. It still means the same day if midnight passes while the page is open.
 */
export function pastDayId(characterId: string, gameDate: GameDate): string {
  return createHash("sha256").update(`${characterId}:${gameDate}`).digest("hex").slice(0, 32);
}

const DATE = { select: { gameDate: true } } as const;
const DAY_MS = 24 * 60 * 60_000;

export type PastDays = {
  /** The days before today that can be logged to, newest first. */
  listed: GameDate[];
  /** Yesterday from 3:00 AM until midnight, or null. Elite quests on their last day wait for it. */
  yesterday: GameDate | null;
  /** Yesterday while the question about it is waiting, or null. Streak news and stale quests wait for it. */
  askAbout: GameDate | null;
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
      passedOver: DATE,
      lateLogouts: DATE,
      // Far enough back to hold yesterday in every time zone, even next to a skipped date.
      logs: { where: { deletedAt: null, gameDate: { gte: new Date(now.getTime() - 5 * DAY_MS) } }, ...DATE, distinct: ["gameDate"] },
    },
  });
  const dates = (rows: readonly { gameDate: Date }[]) => rows.map((r) => gameDateFromDb(r.gameDate));
  const days = {
    now,
    clock: dayClock(character),
    createdOn: gameDateFromDb(character.firstGameDate),
    passedOverDates: dates(character.passedOver),
  };
  const yesterday = closedYesterday(days);
  const isYesterday = (rows: readonly { gameDate: Date }[]) => yesterday !== null && dates(rows).includes(yesterday);
  return {
    listed: otherDays(days),
    yesterday,
    askAbout: yesterdayToAskAbout(yesterday, {
      hasLogs: isYesterday(character.logs),
      ended: isYesterday(character.endedDays),
      answered: isYesterday(character.lateLogouts),
    }),
  };
}

/** Which of the days that are over has the last journey (game/journey.ts). */
export async function journeyDays(
  db: Pick<Tx, "activityLog" | "endedDay" | "passedOverDate">,
  character: DayClockRow & { id: string; journeyShownOn: Date | null },
  now: Date,
): Promise<JourneyDays> {
  const characterId = character.id;
  const { closedThrough, gameDate: today } = dayState(character, now);
  // A day can only be ended before it closes while it's today, or in its late-night window.
  const ended = await db.endedDay.findMany({
    where: { characterId, gameDate: { gt: gameDateToDb(closedThrough) } },
    orderBy: { gameDate: "desc" },
    ...DATE,
  });
  const last = await db.activityLog.findFirst({
    where: {
      characterId,
      deletedAt: null,
      OR: [{ gameDate: { lte: gameDateToDb(closedThrough) } }, { gameDate: { in: ended.map((d) => d.gameDate) } }],
    },
    orderBy: { gameDate: "desc" },
    ...DATE,
  });
  const lastLogged = last && gameDateFromDb(last.gameDate);
  let lastEnded = ended.length > 0 ? gameDateFromDb(ended[0].gameDate) : closedThrough;
  // A date the player never had can't have ended.
  const passedOver = lastLogged === null ? [] : await passedOverDates(db, characterId, lastLogged, today);
  while (passedOver.includes(lastEnded)) lastEnded = shiftGameDate(lastEnded, -1);
  return {
    lastLogged,
    endedByPlayer: lastLogged !== null && (await isDayEnded(db, characterId, lastLogged)),
    lastEnded,
    shownOn: character.journeyShownOn && gameDateFromDb(character.journeyShownOn),
  };
}

/** Puts the question about a day away for good: the player answered it, or logged to that day. */
export async function settleYesterdayQuestion(
  tx: Pick<Tx, "lateLogout">,
  characterId: string,
  gameDate: GameDate,
  now: Date,
): Promise<void> {
  await tx.lateLogout.createMany({
    data: [{ characterId, gameDate: gameDateToDb(gameDate), skippedAt: now }],
    skipDuplicates: true,
  });
}
