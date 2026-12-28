import "server-only";
import { prisma } from "@/server/db";
import { logEarnsEffects } from "@/server/game/effects";
import { addedTimeProblem, endOfYesterday } from "@/server/game/finishYesterday";
import type { GameDate } from "@/server/game/gameDay";
import { characterProgress } from "@/server/game/levels";
import type { Rng } from "@/server/game/quests";
import { loadLastLogs } from "@/server/services/activities";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import {
  DAY_CLOCK_SELECT,
  dayClock,
  dayState,
  gameDateFromDb,
  gameDateToDb,
  pastDayId,
  pastDays,
} from "@/server/services/day";
import { dayClose } from "@/server/services/endDay";
import { LOG_VIEW_INCLUDE, activitiesToLog, dayViews, logViews, logsWithXp, refuseTime, settleDay } from "@/server/services/logs";
import { withLogGains } from "@/server/services/questGains";
import { countFilledDay, countFilledWeek, judgingDay, streakRows, type StreakRows } from "@/server/services/streaks";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { masteryNow, type Mastery } from "@/server/services/upkeep";
import type { CharacterResponse, FinishYesterdayResponse, GameEvent, YesterdayResponse } from "@/lib/types";

// Finishing yesterday's logout (docs/LOGOUT_RITUAL.md, R9.2 of docs/IMPLEMENTATION_SPEC.md). From
// 3:00 AM until midnight the player can finish the day before if they didn't end it, once.
// Everything they add is saved in one request and counts as if it had been logged on time: toward
// the quests that were active then, streaks, attributes, buffs and debuffs, within that day's
// limits. Skipping only puts the question away. The server works out the day; the app sends back
// the id it was given, so a screen left open can't finish a later day by mistake.

type AddedActivity = { activityCode: string; amount: number; doneAt?: Date };

/** The day that can be finished, for the recap and the log form. Null without a character. */
export async function getYesterday(userId: string, now: Date): Promise<YesterdayResponse | null> {
  const character = await prisma.character.findUnique({ where: { userId }, select: { id: true, ...DAY_CLOCK_SELECT } });
  if (!character) return null;
  const { toFinish } = await pastDays(prisma, character.id, now);
  const lastLogs = await loadLastLogs(prisma, character.id);
  if (toFinish === null) return { yesterday: null, lastLogs };
  const [day] = await dayViews(character, [toFinish.gameDate], now);
  return { yesterday: { id: pastDayId("yesterday", character.id, toFinish.gameDate), day }, lastLogs };
}

/**
 * Locks the character and gives the day `dayId` names, or refuses if it can't be finished any
 * more. The lock makes a second request wait, and find the day finished (EX-BACKFILL-001).
 */
async function lockYesterday(tx: Tx, userId: string, dayId: string, now: Date) {
  const character = await lockCharacter(tx, userId);
  const { toFinish } = await pastDays(tx, character.id, now);
  if (toFinish === null || pastDayId("yesterday", character.id, toFinish.gameDate) !== dayId) {
    refuse(409, "DAY_NOT_OPEN", "That day is already written in your chronicle and can't be finished now.");
  }
  return { character, gameDate: toFinish.gameDate };
}

/** Finishes yesterday with everything the player adds to it, which can be nothing. */
export async function finishYesterday(
  userId: string,
  input: { dayId: string; activities: readonly AddedActivity[] },
  now: Date,
  rng: Rng,
): Promise<{ ok: true; response: FinishYesterdayResponse } | ServiceError> {
  // Loaded before the transaction, which may be using the only database connection.
  const streaks = await streakRows();

  let saved: { characterId: string; gameDate: GameDate; logIds: string[]; events: GameEvent[] };
  try {
    saved = await prisma.$transaction(async (tx) => {
      const { character, gameDate } = await lockYesterday(tx, userId, input.dayId, now);
      const key = { characterId: character.id, gameDate: gameDateToDb(gameDate) };
      // Before the day is finished, which can bring a loss that waited for it.
      const mastery = await masteryNow(tx, character.id, now);
      await tx.lateLogout.upsert({
        where: { characterId_gameDate: key },
        create: { ...key, finishedAt: now },
        update: { finishedAt: now },
      });
      const added =
        input.activities.length === 0
          ? { logIds: [], events: [] } // Loading the sheet does the rest.
          : await addToYesterday(tx, { character, gameDate, activities: input.activities, mastery, streaks, now, rng });
      return { characterId: character.id, gameDate, ...added };
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }

  // Loading the sheet judges the day, and ends an Elite quest that was waiting for it.
  const { events } = saved;
  const character = await getCharacterSheet(userId, now, events);
  const row = await prisma.character.findUnique({ where: { userId }, select: DAY_CLOCK_SELECT });
  if (!character || !row) throw new Error("Character missing after finishing yesterday");
  const logs = await prisma.activityLog.findMany({
    where: { id: { in: saved.logIds } },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });
  return {
    ok: true,
    response: {
      character,
      events: await withLogGains(events, now),
      close: await dayClose(saved.characterId, saved.gameDate, character.gameDate),
      ...logsWithXp(await logViews(logs, dayState(row, now), now, { addedLate: true })),
    },
  };
}

/** Saves the activities as logs of `gameDate` and pays for them, inside the caller's lock. */
async function addToYesterday(
  tx: Tx,
  params: {
    character: Awaited<ReturnType<typeof lockCharacter>>;
    gameDate: GameDate;
    activities: readonly AddedActivity[];
    mastery: Mastery;
    streaks: StreakRows;
    now: Date;
    rng: Rng;
  },
): Promise<{ logIds: string[]; events: GameEvent[] }> {
  const { character, gameDate, mastery, streaks, now, rng } = params;
  const characterId = character.id;
  const dbDate = gameDateToDb(gameDate);
  const clock = dayClock(character);

  for (const { doneAt } of params.activities) {
    const problem = doneAt ? addedTimeProblem({ doneAt, yesterday: gameDate, now, clock }) : null;
    if (problem) refuseTime(problem, gameDate);
  }
  const activities = await activitiesToLog(tx, params.activities);
  const quests = await tx.quest.findMany({
    where: { characterId, status: "ACTIVE", upgradeOffer: null },
    select: { pickedAt: true, pickedOn: true },
  });
  const endOfDay = endOfYesterday({
    yesterday: gameDate,
    now,
    clock,
    picks: quests.map((q) => ({ pickedAt: q.pickedAt, pickedOn: gameDateFromDb(q.pickedOn) })),
  });
  const hadLogs = (await tx.activityLog.count({ where: { characterId, gameDate: dbDate, deletedAt: null } })) > 0;
  const earnsEffects = logEarnsEffects({
    level: characterProgress(character.totalXp, character.levelReached).level,
    missedDayEntry: false,
  });
  const logs = await tx.activityLog.createManyAndReturn({
    data: params.activities.map(({ amount, doneAt }, i) => ({
      characterId,
      activityId: activities[i].id,
      amount,
      attribute: activities[i].attribute,
      gameDate: dbDate,
      // A millisecond apart, so the daily limits take them in the order they were added.
      loggedAt: new Date(now.getTime() + i),
      doneAt: doneAt ?? endOfDay,
      earnsEffects,
    })),
    select: { id: true },
  });
  const logIds = logs.map((l) => l.id);

  // The streak first: achievements read it when the day is settled. After a Skip the day is
  // already judged, so it's judged again: a Grace it used comes back and a streak it broke lives on.
  const counted = await countFilledDay(tx, {
    characterId,
    streaks,
    gameDate,
    hadLogs,
    day: await judgingDay(tx, character, now),
  });
  const events = await settleDay(tx, {
    character,
    gameDate,
    nextDate: dayState(character, now).gameDate, // Its buffs and debuffs can reach today's logs.
    change: { newLogIds: logIds },
    mastery,
    confirmed: true, // New logs never take anything away.
    now,
    rng,
  });
  const weekEvents = await countFilledWeek(tx, { characterId, streaks, gameDate });
  return { logIds, events: [...counted.events, ...weekEvents, ...events] };
}

/** Puts the question about yesterday away. The day can still be finished until midnight. */
export async function skipYesterday(
  userId: string,
  dayId: string,
  now: Date,
): Promise<{ ok: true; response: CharacterResponse } | ServiceError> {
  try {
    await prisma.$transaction(async (tx) => {
      const { character, gameDate } = await lockYesterday(tx, userId, dayId, now);
      await tx.lateLogout.createMany({
        data: [{ characterId: character.id, gameDate: gameDateToDb(gameDate), skippedAt: now }],
        skipDuplicates: true,
      });
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  // The streak news that waited for the answer comes with the sheet.
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after skipping yesterday");
  return { ok: true, response: { character, events } };
}
