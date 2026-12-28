import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { FORGED_WEEKLY_STREAK, GYM_SESSION, STREAKS, STREAK_UNITS, type StreakCode } from "@/server/game/config";
import { shiftGameDate, weekStartOf, type DayState, type GameDate } from "@/server/game/gameDay";
import type { Rng } from "@/server/game/quests";
import {
  NEW_STREAK,
  forgedWeeks,
  graceRequirement,
  gymSessionDates,
  judgeDays,
  judgeThrough,
  judgingRange,
  lastClosedPeriodEnd,
  rejudgeFilledDay,
  sessionsByWeek,
  streakMessage,
  summarizeJudging,
  type FilledDayEffect,
  type PeriodDays,
  type StreakState,
} from "@/server/game/streaks";
import {
  DAY_CLOCK_SELECT,
  dayState,
  gameDateFromDb,
  gameDateToDb,
  passedOverDates,
  pastDays,
  type DayClockRow,
} from "@/server/services/day";
import { awardAtDayChange } from "@/server/services/achievements";
import { TRANSACTION_OPTIONS, type Tx } from "@/server/services/tx";
import type { GameEvent, StreakName, StreakView } from "@/lib/types";

// The main streak and the named ones, Well Rested! and Forged Weekly! (docs/STREAK_SYSTEM.md, R2.4
// and R6.5 of docs/IMPLEMENTATION_SPEC.md). They share the rules and the tables. What differs is
// what earns a mark, where the count starts and how long a period is (`firstPeriod`, `markedPeriods`).
//
// Days are judged once they close, at the end of their late-night window (3:00 AM), at the
// next request wherever the character sheet is loaded: every closed day since the last one
// judged, in one transaction with the character row locked. Today is never judged, so a
// log made or deleted today only decides whether today will count. Dates a time zone
// change passed over are skipped. A streak with no record yet is judged from the game date of the
// first log, the first check-in, or the first week with 3 gym sessions, and that first judging
// shows no moments. A week is judged once its Sunday closes.
//
// While the app asks about finishing yesterday, that day isn't judged for any streak, so there's
// no news about it before the answer (`judgingDay`).
//
// Achievements are checked in the same transaction once days are judged (R3.3), since a
// judged day can complete a streak achievement.

type StreakRow = StreakName & {
  id: string;
  code: StreakCode;
  periodDays: PeriodDays;
  activeMessage: string;
  brokenMessage: string;
};
export type StreakRows = Record<StreakCode, StreakRow>;

type ReadDb = Pick<Tx, "activityLog" | "sleepCheckIn">;

let rows: StreakRows | null = null;

/** Every streak's catalog row, created from config the first time it's needed. */
export async function streakRows(): Promise<StreakRows> {
  if (rows) return rows;
  const loaded: Partial<StreakRows> = {};
  for (const streak of STREAKS) loaded[streak.code] = await loadStreakRow(streak);
  rows = loaded as StreakRows;
  return rows;
}

async function loadStreakRow(streak: (typeof STREAKS)[number]): Promise<StreakRow> {
  const { code } = streak;
  const select = { id: true, activeMessage: true, brokenMessage: true } as const;
  const row = await prisma.streak
    .upsert({ where: { code }, create: { ...streak }, update: {}, select })
    .catch((error: unknown) => {
      // Two first requests at once: the unique code lets one create it.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      return prisma.streak.findUniqueOrThrow({ where: { code }, select });
    });
  return {
    ...row,
    code,
    name: code === "MAIN" ? null : streak.name,
    unit: STREAK_UNITS[code],
    periodDays: streak.period === "WEEK" ? 7 : 1,
  };
}

const streakName = ({ name, unit }: StreakRow): StreakName => ({ name, unit });

/** The gym sessions from `from` (or the start) to `to`. */
async function gymSessions(db: ReadDb, characterId: string, from: GameDate | null, to: GameDate): Promise<GameDate[]> {
  const logs = await db.activityLog.findMany({
    where: {
      characterId,
      deletedAt: null,
      activity: { activityGroup: GYM_SESSION.activityGroup },
      gameDate: { gte: from === null ? undefined : gameDateToDb(from), lte: gameDateToDb(to) },
    },
    select: { gameDate: true, amount: true },
  });
  return gymSessionDates(logs.map((l) => ({ gameDate: gameDateFromDb(l.gameDate), amount: l.amount })));
}

/**
 * The player's day as the streaks see it: every closed date is ready to judge, except yesterday
 * while the app asks about finishing it (docs/STREAK_SYSTEM.md).
 */
export async function judgingDay(
  db: Pick<Tx, "character">,
  character: DayClockRow & { id: string },
  now: Date,
): Promise<DayState> {
  return waitingFor(dayState(character, now), (await pastDays(db, character.id, now)).askAbout);
}

const waitingFor = (day: DayState, askAbout: GameDate | null): DayState => ({
  ...day,
  closedThrough: judgeThrough(day.closedThrough, askAbout),
});

/** The first period a streak counts from, up to `last`, or null if it hasn't begun. */
async function firstPeriod(db: ReadDb, code: StreakCode, characterId: string, last: GameDate): Promise<GameDate | null> {
  if (code === "FORGED_WEEKLY") return forgedWeeks(await gymSessions(db, characterId, null, last))[0] ?? null;
  const query = { orderBy: { gameDate: "asc" }, select: { gameDate: true } } as const;
  const gameDate = { lte: gameDateToDb(last) };
  const first =
    code === "MAIN"
      ? await db.activityLog.findFirst({ where: { characterId, deletedAt: null, gameDate }, ...query })
      : await db.sleepCheckIn.findFirst({ where: { characterId, gameDate }, ...query });
  return first ? gameDateFromDb(first.gameDate) : null;
}

/** The periods from `from` to `to` that earned a mark. */
async function markedPeriods(
  db: ReadDb,
  code: StreakCode,
  characterId: string,
  from: GameDate,
  to: GameDate,
): Promise<GameDate[]> {
  if (code === "FORGED_WEEKLY") return forgedWeeks(await gymSessions(db, characterId, from, to));
  const gameDate = { gte: gameDateToDb(from), lte: gameDateToDb(to) };
  const marked =
    code === "MAIN"
      ? await db.activityLog.findMany({
          where: { characterId, deletedAt: null, gameDate },
          select: { gameDate: true },
          distinct: ["gameDate"],
        })
      : await db.sleepCheckIn.findMany({
          where: { characterId, rating: { not: "ROUGH" }, gameDate },
          select: { gameDate: true },
        });
  return marked.map((m) => gameDateFromDb(m.gameDate));
}

/**
 * The day-change work done wherever the character sheet loads: judges every streak's
 * days (or weeks) from the last one judged up to the latest closed one, then checks achievements (the streak
 * ones can unlock now) in the same transaction with the character row locked. A
 * character that existed before R3 went live gets its achievement backfill here once.
 * Returns the moments to show. Safe to call on every request: a day already judged is
 * never judged again, and the quick check before the transaction skips the lock on most
 * requests.
 */
export async function judgeStreaks(characterId: string, now: Date, rng: Rng): Promise<GameEvent[]> {
  const streaks = await streakRows();

  const before = await prisma.character.findUniqueOrThrow({
    where: { id: characterId },
    select: {
      id: true,
      ...DAY_CLOCK_SELECT,
      achievementsBackfilledAt: true,
      streaks: { select: { streakId: true, lastJudgedDate: true } },
    },
  });
  const dayBefore = await judgingDay(prisma, before, now);
  const waiting = await Promise.all(
    Object.values(streaks).map((streak) => {
      const last = before.streaks.find((s) => s.streakId === streak.id)?.lastJudgedDate ?? null;
      return daysToJudge(prisma, characterId, streak, last, dayBefore);
    }),
  );
  if (waiting.every((range) => range === null) && before.achievementsBackfilledAt !== null) return [];

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`;
    // Read again under the lock: another request may have done this already.
    const character = await tx.character.findUniqueOrThrow({
      where: { id: characterId },
      select: { id: true, ...DAY_CLOCK_SELECT, achievementsBackfilledAt: true },
    });
    const day = await judgingDay(tx, character, now);
    const judging = await judgeDaysIn(tx, characterId, streaks.MAIN, day);
    // The named streaks' moments join the main streak's. Achievements follow only the main one.
    for (const streak of [streaks.WELL_RESTED, streaks.FORGED_WEEKLY]) {
      judging.events.push(...(await judgeDaysIn(tx, characterId, streak, day)).events);
    }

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

/** The closed days (or weeks) a streak hasn't judged yet, or null when there are none. */
async function daysToJudge(
  db: ReadDb,
  characterId: string,
  streak: StreakRow,
  lastJudged: Date | null,
  day: DayState,
) {
  const closedThrough = lastClosedPeriodEnd(day.closedThrough, streak.periodDays);
  return judgingRange({
    lastJudged: lastJudged && gameDateFromDb(lastJudged),
    firstLogged: lastJudged ? null : await firstPeriod(db, streak.code, characterId, closedThrough),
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

  const range = await daysToJudge(tx, characterId, streak, record?.lastJudgedDate ?? null, day);
  if (range === null) return { judged: false, events: [] };
  const { from, to } = range;
  const state: StreakState = record?.lastJudgedDate
    ? { count: record.count, best: record.best, graceHeld: record.graceHeld, graceProgress: record.graceProgress }
    : NEW_STREAK;

  const judged = judgeDays({
    state,
    loggedDates: await markedPeriods(tx, streak.code, characterId, from, to),
    from,
    to,
    // A date passed over in the middle of a week can't be a session, but the week still counts.
    passedOver: streak.periodDays === 1 ? await passedOverDates(tx, characterId, from, to) : [],
    periodDays: streak.periodDays,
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
 * Puts a day filled in later, through Missed Day Entry or by finishing yesterday, into the main
 * streak (docs/STREAK_SYSTEM.md, Filled-In Days), inside the caller's lock and after the day's
 * logs are saved. A day already judged is judged again, with every judged day after it; then any
 * closed day not judged yet is judged as usual, the filled day included if it was one of them.
 * `hadLogs` is whether the day had a log before the entry. `day` comes from `judgingDay`. Get
 * `streaks` from `streakRows` before the transaction starts.
 */
export async function countFilledDay(
  tx: Tx,
  params: { characterId: string; streaks: StreakRows; gameDate: GameDate; hadLogs: boolean; day: DayState },
): Promise<{ effect: FilledDayEffect; events: GameEvent[] }> {
  const { characterId, gameDate, day } = params;
  const streak = params.streaks.MAIN;
  const again = await judgeAgain(tx, { characterId, streak, period: gameDate });
  const judging = await judgeDaysIn(tx, characterId, streak, day);
  return {
    effect: again?.effect ?? (params.hadLogs ? "ALREADY_MARKED" : "COUNTED"),
    events: [...(again?.events ?? []), ...judging.events],
  };
}

/**
 * Puts a day filled in later into Forged Weekly!, once its logs are saved. If its week was
 * judged as a miss and now has 3 gym sessions, the streak is judged again from that week. A week not judged yet, or a streak that hasn't begun, waits for the usual judging. Well
 * Rested! never changes: a check-in can't be filled in later.
 */
export async function countFilledWeek(
  tx: Tx,
  params: { characterId: string; streaks: StreakRows; gameDate: GameDate },
): Promise<GameEvent[]> {
  const { characterId, streaks } = params;
  const week = weekStartOf(params.gameDate);
  const marked = await markedPeriods(tx, "FORGED_WEEKLY", characterId, week, shiftGameDate(week, 6));
  if (marked.length === 0) return [];
  return (await judgeAgain(tx, { characterId, streak: streaks.FORGED_WEEKLY, period: week }))?.events ?? [];
}

/**
 * Marks a period that was already judged and judges the streak again from there. Null when the
 * period hasn't been judged yet.
 */
async function judgeAgain(
  tx: Tx,
  params: { characterId: string; streak: StreakRow; period: GameDate },
): Promise<{ effect: FilledDayEffect; events: GameEvent[] } | null> {
  const { characterId, streak, period } = params;
  const record = await tx.characterStreak.findUnique({
    where: { characterId_streakId: { characterId, streakId: streak.id } },
    include: { periods: { select: { periodDate: true, result: true }, orderBy: { periodDate: "asc" } } },
  });

  const lastJudged = record?.lastJudgedDate ? gameDateFromDb(record.lastJudgedDate) : null;
  if (!record || lastJudged === null || period > lastJudged) return null;
  const history = record.periods.map((p) => ({ gameDate: gameDateFromDb(p.periodDate), result: p.result }));
  const first = history[0] && history[0].gameDate < period ? history[0].gameDate : period;
  const rejudged = rejudgeFilledDay({
    history,
    filled: period,
    through: lastJudged,
    best: record.best,
    passedOver: streak.periodDays === 1 ? await passedOverDates(tx, characterId, first, lastJudged) : [],
    periodDays: streak.periodDays,
  });
  const { effect } = rejudged;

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
  const moment = { streak: streakName(streak), graceHeld, count, message };
  const events: GameEvent[] = [];
  if (effect === "RESTORED") events.push({ type: "STREAK_RESTORED", ...moment });
  if (effect === "GRACE_RETURNED") events.push({ type: "STREAK_GRACE_RETURNED", ...moment });
  return { effect, events };
}

function judgingEvents(days: Parameters<typeof summarizeJudging>[0], after: StreakState, streak: StreakRow): GameEvent[] {
  const summary = summarizeJudging(days);
  const events: GameEvent[] = [];
  const active = streakMessage(streak.activeMessage, after.count);
  const name = streakName(streak);
  if (summary.graceUsed > 0) {
    events.push({ type: "STREAK_GRACE_USED", streak: name, used: summary.graceUsed, graceHeld: after.graceHeld, count: after.count, message: active });
  }
  if (summary.graceEarned > 0) {
    events.push({ type: "STREAK_GRACE_EARNED", streak: name, earned: summary.graceEarned, graceHeld: after.graceHeld, count: after.count, message: active });
  }
  if (summary.endedAt !== null) {
    events.push({ type: "STREAK_BROKEN", streak: name, endedAt: summary.endedAt, message: streakMessage(streak.brokenMessage, summary.endedAt) });
  }
  return events;
}

/** The main streak for the character sheet. Call after judging. */
export async function mainStreakView(characterId: string, today: GameDate): Promise<StreakView> {
  const streak = (await streakRows()).MAIN;
  const [record, todayLog] = await Promise.all([
    prisma.characterStreak.findUnique({ where: { characterId_streakId: { characterId, streakId: streak.id } } }),
    prisma.activityLog.findFirst({
      where: { characterId, deletedAt: null, gameDate: gameDateToDb(today) },
      select: { id: true },
    }),
  ]);
  return streakView(streak, record ?? NEW_STREAK, { todayMarked: todayLog !== null, week: null });
}

function streakView(streak: StreakRow, state: StreakState, now: Pick<StreakView, "todayMarked" | "week">): StreakView {
  return {
    ...streakName(streak),
    ...now,
    count: state.count,
    best: state.best,
    graceHeld: state.graceHeld,
    graceProgress: state.graceProgress,
    graceNeeded: graceRequirement(state.graceHeld),
    message: state.count > 0 ? streakMessage(streak.activeMessage, state.count) : null,
  };
}

/**
 * The named streaks the player has, for the character sheet. Call after judging. Well Rested!
 * shows from the first check-in, and Forged Weekly! once a week with 3 gym sessions has been
 * judged.
 */
export async function namedStreakViews(
  character: DayClockRow & { id: string },
  now: Date,
  /** Yesterday, while the app asks about finishing it (`pastDays`). */
  askAbout: GameDate | null,
): Promise<StreakView[]> {
  const { WELL_RESTED, FORGED_WEEKLY } = await streakRows();
  const characterId = character.id;
  const { gameDate, closedThrough } = waitingFor(dayState(character, now), askAbout);
  // Until Sunday closes at 3:00 AM on Monday and is judged, the week so far is still the one ending.
  const week = weekStartOf(shiftGameDate(closedThrough, 1));
  const [records, checkIn, sessions] = await Promise.all([
    prisma.characterStreak.findMany({ where: { characterId, streakId: { in: [WELL_RESTED.id, FORGED_WEEKLY.id] } } }),
    prisma.sleepCheckIn.findUnique({
      where: { characterId_gameDate: { characterId, gameDate: gameDateToDb(gameDate) } },
      select: { rating: true },
    }),
    gymSessions(prisma, characterId, week, shiftGameDate(week, 6)),
  ]);
  const rested = records.find((r) => r.streakId === WELL_RESTED.id);
  const forged = records.find((r) => r.streakId === FORGED_WEEKLY.id);
  const views: StreakView[] = [];
  if (rested || checkIn) {
    const todayMarked = checkIn !== null && checkIn.rating !== "ROUGH";
    views.push(streakView(WELL_RESTED, rested ?? NEW_STREAK, { todayMarked, week: null }));
  }
  if (forged) {
    const target = FORGED_WEEKLY_STREAK.target;
    const count = sessionsByWeek(sessions).get(week) ?? 0;
    views.push(streakView(FORGED_WEEKLY, forged, { todayMarked: count >= target, week: { sessions: count, target } }));
  }
  return views;
}

/** Whether `gameDate` has exactly one log now: the log just made marked the day. */
export async function markedDayJustNow(tx: Tx, characterId: string, gameDate: GameDate): Promise<boolean> {
  const count = await tx.activityLog.count({ where: { characterId, deletedAt: null, gameDate: gameDateToDb(gameDate) } });
  return count === 1;
}
