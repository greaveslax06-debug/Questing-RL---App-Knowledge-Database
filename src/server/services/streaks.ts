import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { MAIN_STREAK } from "@/server/game/config";
import type { DayState, GameDate } from "@/server/game/gameDay";
import type { Rng } from "@/server/game/quests";
import {
  NEW_STREAK,
  graceRequirement,
  judgeDays,
  judgingRange,
  rejudgeFilledDay,
  streakMessage,
  summarizeJudging,
  type FilledDayEffect,
  type StreakState,
} from "@/server/game/streaks";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb, passedOverDates } from "@/server/services/day";
import { awardAtDayChange } from "@/server/services/achievements";
import { TRANSACTION_OPTIONS, type Tx } from "@/server/services/tx";
import type { GameEvent, StreakView } from "@/lib/types";

// The main streak (docs/STREAK_SYSTEM.md, R2.4 of docs/IMPLEMENTATION_SPEC.md).
//
// Days are judged once they close, at the end of their late-night window (3:00 AM), at the
// next request wherever the character sheet is loaded: every closed day since the last one
// judged, in one transaction with the character row locked. Today is never judged, so a
// log made or deleted today only decides whether today will count. Dates a time zone
// change passed over are skipped. A character with no streak record yet is judged from
// the game date of its first log, and that first judging shows no moments.
//
// Achievements are checked in the same transaction once days are judged (R3.3), since a
// judged day can complete a streak achievement.

type StreakRow = { id: string; activeMessage: string; brokenMessage: string };

let mainStreakRow: StreakRow | null = null;

/** The main streak's catalog row, created from config the first time it's needed. */
export async function mainStreak(): Promise<StreakRow> {
  if (mainStreakRow) return mainStreakRow;
  const select = { id: true, activeMessage: true, brokenMessage: true } as const;
  try {
    mainStreakRow = await prisma.streak.upsert({
      where: { code: MAIN_STREAK.code },
      create: { ...MAIN_STREAK },
      update: {},
      select,
    });
  } catch (error) {
    // Two first requests at once: the unique code lets one create it.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    mainStreakRow = await prisma.streak.findUniqueOrThrow({ where: { code: MAIN_STREAK.code }, select });
  }
  return mainStreakRow;
}

/** The first game date with a log, up to `last`, or null. */
async function firstLoggedDate(db: Pick<Tx, "activityLog">, characterId: string, last: GameDate) {
  const first = await db.activityLog.findFirst({
    where: { characterId, deletedAt: null, gameDate: { lte: gameDateToDb(last) } },
    orderBy: { gameDate: "asc" },
    select: { gameDate: true },
  });
  return first ? gameDateFromDb(first.gameDate) : null;
}

/**
 * The day-change work done wherever the character sheet loads: judges every main streak
 * day from the last one judged up to the latest closed one, then checks achievements (the streak
 * ones can unlock now) in the same transaction with the character row locked. A
 * character that existed before R3 went live gets its achievement backfill here once.
 * Returns the moments to show. Safe to call on every request: a day already judged is
 * never judged again, and the quick check before the transaction skips the lock on most
 * requests.
 */
export async function judgeMainStreak(characterId: string, now: Date, rng: Rng): Promise<GameEvent[]> {
  const streak = await mainStreak();

  const before = await prisma.character.findUniqueOrThrow({
    where: { id: characterId },
    select: {
      ...DAY_CLOCK_SELECT,
      achievementsBackfilledAt: true,
      streaks: { where: { streakId: streak.id }, select: { lastJudgedDate: true } },
    },
  });
  const last = before.streaks[0]?.lastJudgedDate ?? null;
  const range = await daysToJudge(prisma, characterId, last, dayState(before, now));
  if (range === null && before.achievementsBackfilledAt !== null) return [];

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`;
    // Read again under the lock: another request may have done this already.
    const character = await tx.character.findUniqueOrThrow({
      where: { id: characterId },
      select: { ...DAY_CLOCK_SELECT, achievementsBackfilledAt: true },
    });
    const day = dayState(character, now);
    const judging = await judgeDaysIn(tx, characterId, streak, day);

    const backfill = character.achievementsBackfilledAt === null;
    if (!judging.judged && !backfill) return judging.events;
    const achievementEvents = await awardAtDayChange(tx, {
      characterId,
      gameDate: gameDateToDb(day.gameDate),
      now,
      backfill,
      rng,
    });
    return [...judging.events, ...achievementEvents];
  }, TRANSACTION_OPTIONS);
}

/** The closed days not judged yet, or null when there are none. */
async function daysToJudge(
  db: Pick<Tx, "activityLog">,
  characterId: string,
  lastJudged: Date | null,
  { closedThrough }: DayState,
) {
  return judgingRange({
    lastJudged: lastJudged && gameDateFromDb(lastJudged),
    firstLogged: lastJudged ? null : await firstLoggedDate(db, characterId, closedThrough),
    closedThrough,
  });
}

/** Judges the closed days not judged yet, inside the caller's lock. */
async function judgeDaysIn(
  tx: Tx,
  characterId: string,
  streak: StreakRow,
  day: DayState,
): Promise<{ judged: boolean; events: GameEvent[] }> {
  const record = await tx.characterStreak.findUnique({
    where: { characterId_streakId: { characterId, streakId: streak.id } },
  });

  const range = await daysToJudge(tx, characterId, record?.lastJudgedDate ?? null, day);
  if (range === null) return { judged: false, events: [] };
  const { from, to } = range;
  const state: StreakState = record?.lastJudgedDate
    ? { count: record.count, best: record.best, graceHeld: record.graceHeld, graceProgress: record.graceProgress }
    : NEW_STREAK;

  const logged = await tx.activityLog.findMany({
    where: { characterId, deletedAt: null, gameDate: { gte: gameDateToDb(from), lte: gameDateToDb(to) } },
    select: { gameDate: true },
    distinct: ["gameDate"],
  });
  const judged = judgeDays({
    state,
    loggedDates: logged.map((l) => gameDateFromDb(l.gameDate)),
    from,
    to,
    passedOver: await passedOverDates(tx, characterId, from, to),
  });

  const data = { ...judged.state, lastJudgedDate: gameDateToDb(to) };
  const saved = record
    ? await tx.characterStreak.update({ where: { id: record.id }, data, select: { id: true } })
    : await tx.characterStreak.create({ data: { characterId, streakId: streak.id, ...data }, select: { id: true } });
  // The unique (streak, date) pair is the backstop against judging a day twice.
  await tx.streakPeriod.createMany({
    data: judged.days.map((d) => ({ characterStreakId: saved.id, periodDate: gameDateToDb(d.gameDate), result: d.result })),
  });

  // The first judging of a character's history shows no streak moments.
  if (!record?.lastJudgedDate) return { judged: true, events: [] };
  return { judged: true, events: judgingEvents(judged.days, judged.state, streak) };
}

/**
 * Puts a day filled in through Missed Day Entry into the main streak (docs/STREAK_SYSTEM.md,
 * Filled-In Days), inside the caller's lock and after the day's logs are saved. A day
 * already judged is judged again, with every judged day after it; then any closed day not
 * judged yet is judged as usual, the filled day included if it was one of them.
 * `hadLogs` is whether the day had a log before the entry. Get `streak` from
 * `mainStreak` before the transaction starts.
 */
export async function countFilledDay(
  tx: Tx,
  params: { characterId: string; streak: StreakRow; gameDate: GameDate; hadLogs: boolean; day: DayState },
): Promise<{ effect: FilledDayEffect; events: GameEvent[] }> {
  const { characterId, streak, gameDate, day } = params;
  const record = await tx.characterStreak.findUnique({
    where: { characterId_streakId: { characterId, streakId: streak.id } },
    include: { periods: { select: { periodDate: true, result: true }, orderBy: { periodDate: "asc" } } },
  });

  let effect: FilledDayEffect = params.hadLogs ? "ALREADY_MARKED" : "COUNTED";
  const events: GameEvent[] = [];
  const lastJudged = record?.lastJudgedDate ? gameDateFromDb(record.lastJudgedDate) : null;
  if (record && lastJudged !== null && gameDate <= lastJudged) {
    const history = record.periods.map((p) => ({ gameDate: gameDateFromDb(p.periodDate), result: p.result }));
    const first = history[0] && history[0].gameDate < gameDate ? history[0].gameDate : gameDate;
    const rejudged = rejudgeFilledDay({
      history,
      filled: gameDate,
      through: lastJudged,
      best: record.best,
      passedOver: await passedOverDates(tx, characterId, first, lastJudged),
    });
    effect = rejudged.effect;

    const stored = new Map(history.map((h) => [h.gameDate, h.result]));
    const changed = rejudged.days.filter((d) => stored.get(d.gameDate) !== d.result);
    await tx.streakPeriod.deleteMany({
      where: { characterStreakId: record.id, periodDate: { in: changed.map((d) => gameDateToDb(d.gameDate)) } },
    });
    await tx.streakPeriod.createMany({
      data: changed.map((d) => ({ characterStreakId: record.id, periodDate: gameDateToDb(d.gameDate), result: d.result })),
    });
    await tx.characterStreak.update({ where: { id: record.id }, data: rejudged.state });

    const { count, graceHeld } = rejudged.state;
    const message = streakMessage(streak.activeMessage, count);
    if (effect === "RESTORED") events.push({ type: "STREAK_RESTORED", graceHeld, count, message });
    if (effect === "GRACE_RETURNED") events.push({ type: "STREAK_GRACE_RETURNED", graceHeld, count, message });
  }

  const judging = await judgeDaysIn(tx, characterId, streak, day);
  return { effect, events: [...events, ...judging.events] };
}

function judgingEvents(days: Parameters<typeof summarizeJudging>[0], after: StreakState, streak: StreakRow): GameEvent[] {
  const summary = summarizeJudging(days);
  const events: GameEvent[] = [];
  const active = streakMessage(streak.activeMessage, after.count);
  if (summary.graceUsed > 0) {
    events.push({ type: "STREAK_GRACE_USED", used: summary.graceUsed, graceHeld: after.graceHeld, count: after.count, message: active });
  }
  if (summary.graceEarned > 0) {
    events.push({ type: "STREAK_GRACE_EARNED", earned: summary.graceEarned, graceHeld: after.graceHeld, count: after.count, message: active });
  }
  if (summary.endedAt !== null) {
    events.push({ type: "STREAK_BROKEN", endedAt: summary.endedAt, message: streakMessage(streak.brokenMessage, summary.endedAt) });
  }
  return events;
}

/** The main streak for the character sheet. Call after judging. */
export async function mainStreakView(characterId: string, today: GameDate): Promise<StreakView> {
  const streak = await mainStreak();
  const [record, todayLog] = await Promise.all([
    prisma.characterStreak.findUnique({ where: { characterId_streakId: { characterId, streakId: streak.id } } }),
    prisma.activityLog.findFirst({
      where: { characterId, deletedAt: null, gameDate: gameDateToDb(today) },
      select: { id: true },
    }),
  ]);
  const state = record ?? NEW_STREAK;
  return {
    count: state.count,
    best: state.best,
    graceHeld: state.graceHeld,
    graceProgress: state.graceProgress,
    graceNeeded: graceRequirement(state.graceHeld),
    todayMarked: todayLog !== null,
    message: state.count > 0 ? streakMessage(streak.activeMessage, state.count) : null,
  };
}

/** Whether `gameDate` has exactly one log now: the log just made marked the day. */
export async function markedDayJustNow(tx: Tx, characterId: string, gameDate: GameDate): Promise<boolean> {
  const count = await tx.activityLog.count({ where: { characterId, deletedAt: null, gameDate: gameDateToDb(gameDate) } });
  return count === 1;
}
