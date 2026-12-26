import "server-only";
import { activeEffects, earnedEffects, effectSummary, type ActiveEffect, type EffectLog, type EffectMoment, type EffectRule } from "@/server/game/effects";
import type { StrainLimits } from "@/server/game/attributes";
import { EFFECTS, type EffectCode, type EffectDefinition } from "@/server/game/config";
import { dateEndsAt, previousGameDate, type GameDate } from "@/server/game/gameDay";
import { logLoad } from "@/server/game/attributes";
import { LOAD_SELECT, allPassedOverDates, loadInputs, strainLimitsOn, type AttributesDb } from "@/server/services/attributes";
import { gameDateFromDb, gameDateToDb } from "@/server/services/day";
import type { DayRecapView, EffectView } from "@/lib/types";

// Buffs and debuffs (docs/BUFFS_DEBUFFS.md, R6.3 of docs/IMPLEMENTATION_SPEC.md). The rules
// are in game/effects.ts. Nothing is stored about an effect: it's worked out from the logs of
// its day and the day before, which say whether they can earn one (ActivityLog.earnsEffects).

/** What the effects of a game date are worked out from. */
export type EffectDay = {
  gameDate: GameDate;
  dayBefore: GameDate;
  /** Both days' logs in the order they were made, deleted ones left out. */
  logs: EffectLog[];
  /** The strain limits of the day before. */
  limits: StrainLimits;
};

async function loadEffectLogs(db: AttributesDb, characterId: string, dates: readonly GameDate[]): Promise<EffectLog[]> {
  const logs = await db.activityLog.findMany({
    where: { characterId, deletedAt: null, gameDate: { in: dates.map(gameDateToDb) } },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    select: {
      ...LOAD_SELECT,
      id: true,
      loggedAt: true,
      activity: { select: { ...LOAD_SELECT.activity.select, effectRules: true } },
    },
  });
  const loadInput = await loadInputs(db, logs.map((l) => l.activity.activityGroup));
  return logs.map((l) => ({
    id: l.id,
    gameDate: gameDateFromDb(l.gameDate),
    loggedAt: l.loggedAt,
    amount: l.amount,
    // Written only by the seed, which checks every rule (catalog/catalog.ts).
    effectRules: l.activity.effectRules as unknown as EffectRule[],
    attribute: l.attribute,
    load: logLoad(loadInput(l)),
    intensityScore: l.activity.intensityScore,
    earnsEffects: l.earnsEffects,
  }));
}

export async function loadEffectDay(db: AttributesDb, characterId: string, gameDate: GameDate): Promise<EffectDay> {
  const dayBefore = previousGameDate(gameDate, await allPassedOverDates(db, characterId));
  const [logs, limits] = await Promise.all([
    loadEffectLogs(db, characterId, [dayBefore, gameDate]),
    strainLimitsOn(db, characterId, dayBefore),
  ]);
  return { gameDate, dayBefore, logs, limits };
}

/** The effects active at a moment of the day. Well Rested joins them with the sleep check-in (R6.4). */
export function effectsAt(day: EffectDay, moment: Omit<EffectMoment, "gameDate">): ActiveEffect[] {
  const { gameDate, dayBefore, logs, limits } = day;
  return activeEffects({ moment: { ...moment, gameDate }, logs, dayBefore, limits, sleepRating: null });
}

const definition = (effect: EffectCode): EffectDefinition => EFFECTS[effect];

/** The active effects as the Character tab lists them, with what earned each and when it ends. */
export async function loadEffectsView(
  db: AttributesDb,
  params: { characterId: string; gameDate: GameDate; timeZone: string; now: Date },
): Promise<EffectView[]> {
  const day = await loadEffectDay(db, params.characterId, params.gameDate);
  const active = effectsAt(day, { at: params.now, logId: null });
  const logs = await db.activityLog.findMany({
    where: { id: { in: active.flatMap((e) => e.earnedBy) } },
    orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
    select: { id: true, amount: true, activity: { select: { name: true, unit: true } } },
  });
  return active.map((e) => ({
    name: definition(e.effect).name,
    kind: definition(e.effect).kind,
    does: effectSummary(e),
    note: definition(e.effect).note ?? null,
    endsAt: (e.endsAt ?? dateEndsAt(params.gameDate, params.timeZone)).toISOString(),
    earnedBy: logs
      .filter((l) => e.earnedBy.includes(l.id))
      .map((l) => ({ id: l.id, activityName: l.activity.name, amount: l.amount, unit: l.activity.unit })),
  }));
}

/** The buffs and debuffs a day's logs earned, for its recap. Its debuffs are for the day after. */
export async function earnedOnDay(db: AttributesDb, characterId: string, gameDate: GameDate): Promise<DayRecapView["effects"]> {
  const [logs, limits] = await Promise.all([
    loadEffectLogs(db, characterId, [gameDate]),
    strainLimitsOn(db, characterId, gameDate),
  ]);
  return earnedEffects({ gameDate, logs, limits }).map((e) => ({
    name: definition(e.effect).name,
    kind: definition(e.effect).kind,
    does: effectSummary(e),
  }));
}
