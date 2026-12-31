import "server-only";
import type { Prisma } from "@prisma/client";
import { activeEffects, earnedEffects, effectSummary, inDoneOrder, type ActiveEffect, type EffectLog, type EffectMoment, type EffectRule } from "@/server/game/effects";
import type { StrainLimits } from "@/server/game/attributes";
import { addedToOlderDay } from "@/server/game/anotherDay";
import { EFFECTS, type EffectCode, type EffectDefinition } from "@/server/game/config";
import { dateEndsAt, previousGameDate, type GameDate } from "@/server/game/gameDay";
import { logLoad } from "@/server/game/attributes";
import { LOAD_SELECT, allPassedOverDates, loadInputs, strainLimitsOn, type AttributesDb } from "@/server/services/attributes";
import type { Tx } from "@/server/services/tx";
import { gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { ratingAt } from "@/server/game/sleep";
import type { SleepRating } from "@/lib/sleep";
import { artOf } from "@/lib/activityArt";
import { shownActivity } from "@/lib/format";
import type { DayRecapView, EffectView } from "@/lib/types";

// Buffs and debuffs (docs/BUFFS_DEBUFFS.md, R6.3 of docs/IMPLEMENTATION_SPEC.md). The rules
// are in game/effects.ts. Nothing is stored about an effect: it's worked out from the logs of
// its day and the day before, which say whether they can earn one (ActivityLog.earnsEffects).

type Db = AttributesDb & Pick<Tx, "sleepCheckIn">;

/** What the effects of a game date are worked out from. */
export type EffectDay = {
  gameDate: GameDate;
  dayBefore: GameDate;
  /** Both days' logs in the order they were done, deleted ones left out. */
  logs: EffectLog[];
  /** The strain limits of the day before. */
  limits: StrainLimits;
  /** Every rating the date's check-in has had. */
  ratings: { rating: SleepRating; ratedAt: Date }[];
};

/** The ratings a game date's check-in has had. The latest is the one it has now. */
async function loadRatings(db: Db, characterId: string, gameDate: GameDate): Promise<EffectDay["ratings"]> {
  const checkIn = await db.sleepCheckIn.findUnique({
    where: { characterId_gameDate: { characterId, gameDate: gameDateToDb(gameDate) } },
    select: { changes: { select: { rating: true, ratedAt: true } } },
  });
  return checkIn?.changes ?? [];
}

const loadEffectLogs = (db: AttributesDb, characterId: string, dates: readonly GameDate[]) =>
  findEffectLogs(db, { characterId, gameDate: { in: dates.map(gameDateToDb) } });

/** One log as the effects see it now, before a correction changes it. */
export async function loadEffectLog(db: AttributesDb, logId: string): Promise<EffectLog> {
  const [log] = await findEffectLogs(db, { id: logId });
  return log;
}

async function findEffectLogs(db: AttributesDb, where: Prisma.ActivityLogWhereInput): Promise<EffectLog[]> {
  const logs = await db.activityLog.findMany({
    where: { ...where, deletedAt: null },
    select: {
      ...LOAD_SELECT,
      id: true,
      doneAt: true,
      loggedAt: true,
      missedDayEntry: true,
      activity: { select: { ...LOAD_SELECT.activity.select, effectRules: true } },
      character: { select: { timeZone: true, passedOver: { select: { gameDate: true } } } },
    },
  });
  const loadInput = await loadInputs(db, logs.map((l) => l.activity.activityGroup));
  const effectLogs = logs.map((l) => {
    const day = { gameDate: gameDateFromDb(l.gameDate), loggedAt: l.loggedAt };
    const passedOver = l.character.passedOver.map((p) => gameDateFromDb(p.gameDate));
    return {
      ...day,
      id: l.id,
      doneAt: l.doneAt,
      amount: l.amount,
      // Written only by the seed, which checks every rule (catalog/catalog.ts).
      effectRules: l.activity.effectRules as unknown as EffectRule[],
      attribute: l.attribute,
      load: logLoad(loadInput(l)),
      intensityScore: l.activity.intensityScore,
      earnsEffects: l.earnsEffects,
      // One that earns them was never added to an older day, wherever the player has moved since.
      takesEffects: !l.missedDayEntry && (l.earnsEffects || !addedToOlderDay(day, l.character.timeZone, passedOver)),
    };
  });
  return inDoneOrder(effectLogs);
}

export async function loadEffectDay(db: Db, characterId: string, gameDate: GameDate): Promise<EffectDay> {
  const dayBefore = previousGameDate(gameDate, await allPassedOverDates(db, characterId));
  const [logs, limits, ratings] = await Promise.all([
    loadEffectLogs(db, characterId, [dayBefore, gameDate]),
    strainLimitsOn(db, characterId, dayBefore),
    loadRatings(db, characterId, gameDate),
  ]);
  return { gameDate, dayBefore, logs, limits, ratings };
}

/** The effects one of the day's logs gets: those active when it was done. */
export function effectsForLog(day: EffectDay, log: Pick<EffectLog, "id" | "doneAt">): ActiveEffect[] {
  return effectsAt(day, { at: log.doneAt, logId: log.id });
}

/** The effects active just after one of the day's logs was done, what it earned included. */
export function effectsAfterLog(day: EffectDay, log: Pick<EffectLog, "id" | "doneAt">): ActiveEffect[] {
  const upToLog = day.logs.slice(0, day.logs.findIndex((l) => l.id === log.id) + 1);
  return effectsAt({ ...day, logs: upToLog }, { at: log.doneAt, logId: null });
}

/** The effects active at a moment of the day. Well Rested follows the rating of that moment. */
export function effectsAt(day: EffectDay, moment: Omit<EffectMoment, "gameDate">): ActiveEffect[] {
  const { gameDate, dayBefore, logs, limits } = day;
  return activeEffects({ moment: { ...moment, gameDate }, logs, dayBefore, limits, sleepRating: ratingAt(day.ratings, moment.at) });
}

const definition = (effect: EffectCode): EffectDefinition => EFFECTS[effect];

/** The active effects as the Character tab lists them, with what earned each and when it ends. */
export async function loadEffectsView(
  db: Db,
  params: { characterId: string; gameDate: GameDate; timeZone: string; now: Date },
): Promise<EffectView[]> {
  const day = await loadEffectDay(db, params.characterId, params.gameDate);
  const active = effectsAt(day, { at: params.now, logId: null });
  const logs = await db.activityLog.findMany({
    where: { id: { in: active.flatMap((e) => e.earnedBy) } },
    orderBy: [{ doneAt: "asc" }, { loggedAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      amount: true,
      activity: {
        select: { name: true, unit: true, versionsDifferBy: true, activityGroup: true, likeGroup: true, specialization: true, attribute: true },
      },
    },
  });
  return active.map((e) => ({
    name: definition(e.effect).name,
    kind: definition(e.effect).kind,
    does: effectSummary(e),
    note: definition(e.effect).note ?? null,
    endsAt: (e.endsAt ?? dateEndsAt(params.gameDate, params.timeZone)).toISOString(),
    earnedBy: logs
      .filter((l) => e.earnedBy.includes(l.id))
      .map((l) => ({ id: l.id, amount: l.amount, art: artOf(l.activity), ...shownActivity(l.activity) })),
    checkIn: definition(e.effect).earnedBy === "SLEEP" ? ratingAt(day.ratings, params.now) : null,
  }));
}

/** The buffs and debuffs a day's logs and check-in earned, for its recap. Its debuffs are for the day after. */
export async function earnedOnDay(db: Db, characterId: string, gameDate: GameDate): Promise<DayRecapView["effects"]> {
  const [logs, limits, checkIn] = await Promise.all([
    loadEffectLogs(db, characterId, [gameDate]),
    strainLimitsOn(db, characterId, gameDate),
    db.sleepCheckIn.findUnique({
      where: { characterId_gameDate: { characterId, gameDate: gameDateToDb(gameDate) } },
      select: { rating: true },
    }),
  ]);
  return earnedEffects({ gameDate, logs, limits, sleepRating: checkIn?.rating ?? null }).map((e) => ({
    name: definition(e.effect).name,
    kind: definition(e.effect).kind,
    does: effectSummary(e),
  }));
}
