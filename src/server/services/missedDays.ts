import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/server/db";
import type { GameDate } from "@/server/game/gameDay";
import type { Rng } from "@/server/game/quests";
import { loadLastLogs } from "@/server/services/activities";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { DAY_CLOCK_SELECT, dayState, fillableDates, gameDateToDb } from "@/server/services/day";
import { LOG_VIEW_INCLUDE, activitiesToLog, logViews, settleDay } from "@/server/services/logs";
import { countFilledDay, countFilledWeek, streakRows } from "@/server/services/streaks";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse } from "@/server/services/tx";
import type { FillMissedDayResponse, FilledDayView, GameEvent, MissedDaysResponse } from "@/lib/types";

// Missed Day Entry (docs/LOGOUT_RITUAL.md, R4.4 of docs/IMPLEMENTATION_SPEC.md). The
// player picks one of the days the server lists and saves everything they did that day in
// one request. The logs get that day's date and its full rewards, within limits shared
// with any logs the day already has, and the streak is judged again from that day. Quests
// never move: the logs are marked, and quest progress skips marked logs. The day is then
// closed to entry.

type Result = { ok: true; response: FillMissedDayResponse } | ServiceError;

/**
 * The id the app sends back to pick a day, so it never sends a date (EX-BACKFILL-003). It
 * only ever picks from the server's own list: the server works out the id of each day on
 * the list and looks for a match, so an id for any other day is refused. Unlike a place in
 * the list, it still means the same day if midnight passes while the page is open.
 */
function missedDayId(characterId: string, gameDate: GameDate): string {
  return createHash("sha256").update(`missed-day:${characterId}:${gameDate}`).digest("hex").slice(0, 32);
}

/**
 * The days the player can fill in, newest first, with the logs each already has, and what the log
 * form starts with. Null without a character.
 */
export async function getMissedDays(userId: string, now: Date): Promise<MissedDaysResponse | null> {
  const character = await prisma.character.findUnique({ where: { userId }, select: { id: true, ...DAY_CLOCK_SELECT } });
  if (!character) return null;
  const dates = await fillableDates(prisma, character.id, now);
  const logs = await prisma.activityLog.findMany({
    where: { characterId: character.id, gameDate: { in: dates.map(gameDateToDb) }, deletedAt: null },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });
  const views = await logViews(logs, dayState(character, now));
  const days = dates.map((gameDate) => ({
    id: missedDayId(character.id, gameDate),
    gameDate,
    logs: views.filter((l) => l.gameDate === gameDate),
  }));
  return { days, lastLogs: await loadLastLogs(prisma, character.id) };
}

/** Saves everything the player did on one of the listed days, and closes that day to entry. */
export async function fillMissedDay(
  userId: string,
  input: { dayId: string; activities: readonly { activityCode: string; amount: number }[] },
  now: Date,
  rng: Rng,
): Promise<Result> {
  // Loaded before the transaction, which may be using the only database connection.
  const streaks = await streakRows();

  let saved: { gameDate: GameDate; logIds: string[]; effect: FilledDayView["streak"]["effect"]; events: GameEvent[] };
  try {
    saved = await prisma.$transaction(async (tx) => {
      // The lock makes a second request wait, and find the day already filled in (EX-BACKFILL-004).
      const character = await lockCharacter(tx, userId);
      const dates = await fillableDates(tx, character.id, now);
      const gameDate = dates.find((date) => missedDayId(character.id, date) === input.dayId);
      if (gameDate === undefined) {
        refuse(409, "DAY_NOT_OPEN", "That day is already written in your chronicle and can't be filled in now.");
      }
      const dbDate = gameDateToDb(gameDate);

      const [activities, earlierLogs] = await Promise.all([
        activitiesToLog(tx, input.activities),
        tx.activityLog.count({ where: { characterId: character.id, gameDate: dbDate, deletedAt: null } }),
      ]);
      const rows = input.activities.map(({ amount }, i) => {
        const activity = activities[i];
        return {
          characterId: character.id,
          activityId: activity.id,
          amount,
          attribute: activity.attribute,
          gameDate: dbDate,
          // A millisecond apart, so the daily limits take them in the order they were added.
          loggedAt: new Date(now.getTime() + i),
          doneAt: new Date(now.getTime() + i),
          missedDayEntry: true,
        };
      });

      await tx.filledDay.create({ data: { characterId: character.id, gameDate: dbDate, filledAt: now } });
      const logs = await tx.activityLog.createManyAndReturn({ data: rows, select: { id: true } });
      const logIds = logs.map((l) => l.id);

      // The streak first: achievements read it when the day is settled.
      const counted = await countFilledDay(tx, {
        characterId: character.id,
        streaks,
        gameDate,
        hadLogs: earlierLogs > 0,
        day: dayState(character, now),
      });
      const events = await settleDay(tx, {
        character,
        gameDate,
        nextDate: null, // Its logs earn no effects, so nothing after them changes.
        change: { newLogIds: logIds },
        confirmed: true, // New logs never take anything away.
        now,
        rng,
      });
      const weekEvents = await countFilledWeek(tx, { characterId: character.id, streaks, gameDate });
      return { gameDate, logIds, effect: counted.effect, events: [...counted.events, ...weekEvents, ...events] };
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }

  const events = saved.events;
  const character = await getCharacterSheet(userId, now, events);
  const left = await getMissedDays(userId, now);
  const logs = await prisma.activityLog.findMany({
    where: { id: { in: saved.logIds } },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });
  const row = await prisma.character.findUnique({ where: { userId }, select: DAY_CLOCK_SELECT });
  if (!character || !left || !row) throw new Error("Character missing after filling in a day");
  return {
    ok: true,
    response: {
      character,
      events,
      filled: {
        gameDate: saved.gameDate,
        logs: await logViews(logs, dayState(row, now)),
        streak: { count: character.streak.count, effect: saved.effect },
      },
      ...left,
    },
  };
}
