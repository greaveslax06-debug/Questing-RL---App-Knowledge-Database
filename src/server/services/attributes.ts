import "server-only";
import { prisma } from "@/server/db";
import {
  NO_POINTS,
  attributeLevelUps,
  attributeProgress,
  attributeUpkeep,
  creditDays,
  dayLoads,
  fullPools,
  logLoad,
  optimalLoad,
  poolOptimalLoads,
  sessionsToNextLevel,
  strainLimits,
  isStrained,
  logCredits,
  trainingOn,
  type AttributeLevels,
  type AttributePoints,
  type AttributeUpkeep,
  type DatedTraining,
  type DayCredit,
  type DayLoad,
  type DayPools,
  type LoadInput,
  type LogCredit,
  type StrainLimits,
  type TrainingProfile,
} from "@/server/game/attributes";
import { ATTRIBUTE_INFO, ATTRIBUTE_RECENT_DAYS, BUILT_ATTRIBUTES, OVERTRAINING, type BuiltAttribute, type LoadPool, type StrainAttribute } from "@/server/game/config";
import { previousGameDate, shiftGameDate, type GameDate } from "@/server/game/gameDay";
import { nextVersion } from "@/server/game/versions";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { TRANSACTION_OPTIONS, type Tx } from "@/server/services/tx";
import { upkeepView } from "@/server/services/upkeep";
import type { AttributeView, GameEvent } from "@/lib/types";

// Attributes (docs/ATTRIBUTES.md, R5.3 of docs/IMPLEMENTATION_SPEC.md). The rules are in
// game/attributes.ts. Each game day's credit is saved per attribute, and an attribute's
// level comes from the sum. Credit is never added to: whenever a day's logs change, that
// day and every later one are worked out again, with the character row locked. The saved points are
// before any fading or doubling, which `loadAttributeUpkeep` adds.

export type AttributesDb = Pick<
  Tx,
  "activity" | "activityLog" | "attributeCredit" | "character" | "passedOverDate" | "trainingAnswers"
>;
type Db = AttributesDb;

/**
 * What a log's load comes from. The attribute is the log's own, from when it was made: an
 * activity that has since moved to another attribute keeps what its earlier logs built
 * (docs/ATTRIBUTES.md, Load Pools).
 */
export const LOAD_SELECT = {
  gameDate: true,
  amount: true,
  attribute: true,
  earnsEffects: true,
  activity: {
    select: { code: true, activityGroup: true, attributePoints: true, defaultAmount: true, intensityScore: true },
  },
} as const;

/** Works out what logs' loads come from, which needs the other versions of their activities. */
export async function loadInputs(
  db: Db,
  activityGroups: readonly string[],
): Promise<(log: { amount: number; activity: LoggedVersion }) => LoadInput> {
  const versions = await db.activity.findMany({
    where: { activityGroup: { in: [...new Set(activityGroups)] } },
    select: {
      code: true,
      activityGroup: true,
      intensity: true,
      attributePoints: true,
      defaultAmount: true,
      versionsDifferBy: true,
    },
  });
  return ({ amount, activity: { code, activityGroup, attributePoints, defaultAmount } }) => ({
    amount,
    attributePoints,
    defaultAmount,
    next: nextVersion(code, versions.filter((v) => v.activityGroup === activityGroup)),
  });
}

type LoggedVersion = { code: string; activityGroup: string; attributePoints: number; defaultAmount: number };

async function loadsFromLogs(db: Db, characterId: string, gameDate?: GameDate): Promise<DayLoad[]> {
  const logs = await db.activityLog.findMany({
    where: { characterId, deletedAt: null, gameDate: gameDate && gameDateToDb(gameDate) },
    select: LOAD_SELECT,
  });
  const loadInput = await loadInputs(db, logs.map((l) => l.activity.activityGroup));
  return dayLoads(
    logs.map((l) => ({
      ...loadInput(l),
      attribute: l.attribute,
      gameDate: gameDateFromDb(l.gameDate),
      intensityScore: l.activity.intensityScore,
      earnsEffects: l.earnsEffects,
    })),
  );
}

/** Every date the character's time zone changes skipped. */
export async function allPassedOverDates(db: Db, characterId: string): Promise<GameDate[]> {
  const rows = await db.passedOverDate.findMany({ where: { characterId }, select: { gameDate: true } });
  return rows.map((r) => gameDateFromDb(r.gameDate));
}

async function trainingHistory(db: Db, characterId: string): Promise<DatedTraining[]> {
  const rows = await db.trainingAnswers.findMany({ where: { characterId } });
  return rows.map(({ fromGameDate, birthYear, strengthFrequency, cardioFrequency }) => ({
    fromGameDate: gameDateFromDb(fromGameDate),
    profile: { birthYear, strengthFrequency, cardioFrequency },
  }));
}

/**
 * The credit saved for all of a character's days, or only those before `before`: day by day since
 * attributes can fade, and as one total for the days before that.
 */
async function savedCredit(
  db: Db,
  characterId: string,
  before?: GameDate,
): Promise<{ pointsBefore: AttributePoints; credits: DayCredit[]; startsOn: GameDate | null; passedOver: GameDate[] }> {
  // One query, as every request that shows attributes needs it more than once.
  const { upkeepStartsOn, attributeCredits: rows, passedOver } = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    select: {
      upkeepStartsOn: true,
      attributeCredits: { where: { gameDate: before && { lt: gameDateToDb(before) } }, orderBy: { gameDate: "asc" } },
      passedOver: { select: { gameDate: true } },
    },
  });
  const startsOn = upkeepStartsOn && gameDateFromDb(upkeepStartsOn);
  const pointsBefore = { ...NO_POINTS } as Record<BuiltAttribute, number>;
  const credits: DayCredit[] = [];
  for (const { attribute: saved, gameDate, load, strain, points } of rows) {
    const day = { attribute: saved as BuiltAttribute, gameDate: gameDateFromDb(gameDate), load, strain, points };
    if (startsOn !== null && day.gameDate >= startsOn) credits.push(day);
    else pointsBefore[day.attribute] += points;
  }
  return { pointsBefore, credits, startsOn, passedOver: passedOver.map((p) => gameDateFromDb(p.gameDate)) };
}

/**
 * Where each attribute stands on `at.today`, fading included, from all its days or only those before
 * `before`. Without `settledThrough`, every loss counts from its date.
 */
export async function loadAttributeUpkeep(
  db: Db,
  characterId: string,
  at: { today: GameDate; settledThrough: GameDate | null },
  before?: GameDate,
): Promise<AttributeUpkeep> {
  return attributeUpkeep({ ...(await savedCredit(db, characterId, before)), ...at });
}

const pointsOf = (upkeep: AttributeUpkeep): AttributePoints => ({
  STR: upkeep.STR.total,
  END: upkeep.END.total,
  DEX: upkeep.DEX.total,
  KNO: upkeep.KNO.total,
  FOC: upkeep.FOC.total,
  CHA: upkeep.CHA.total,
});

/** The level each attribute had at the start of a game date. */
async function levelsAtStart(
  db: Db,
  characterId: string,
  gameDate: GameDate,
  answers: readonly DatedTraining[],
): Promise<AttributeLevels> {
  const { attributesBackfilledAt } = await db.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { attributesBackfilledAt: true },
  });
  // Before its backfill a character has no saved credit yet, so its levels come from its logs.
  const points =
    attributesBackfilledAt === null
      ? creditDays({
          pointsBefore: NO_POINTS,
          loads: (await loadsFromLogs(db, characterId)).filter((d) => d.gameDate < gameDate),
          answers,
          passedOver: await allPassedOverDates(db, characterId),
        }).pointsAfter
      : pointsOf(await loadAttributeUpkeep(db, characterId, { today: gameDate, settledThrough: null }, gameDate));
  const levels = Object.fromEntries(BUILT_ATTRIBUTES.map((a) => [a, attributeProgress(points[a]).level]));
  return levels as Record<BuiltAttribute, number>;
}

/** How much strain makes a game date Overtrained (docs/ATTRIBUTES.md, Overtraining). */
export async function strainLimitsOn(db: Db, characterId: string, gameDate: GameDate): Promise<StrainLimits> {
  const answers = await trainingHistory(db, characterId);
  return strainLimits(await levelsAtStart(db, characterId, gameDate, answers), trainingOn(answers, gameDate), gameDate);
}

/**
 * A game date's logs (deleted ones left out) in the order they count, and each load pool's
 * optimal load that day, from the levels the attributes had at its start (docs/ATTRIBUTES.md,
 * Load Pools), with those levels and the training answers behind it.
 */
export async function loadDayPools(
  db: Db,
  characterId: string,
  gameDate: GameDate,
): Promise<DayPools & { levels: AttributeLevels; profile: TrainingProfile }> {
  const [logs, answers] = await Promise.all([
    db.activityLog.findMany({
      where: { characterId, deletedAt: null, gameDate: gameDateToDb(gameDate) },
      orderBy: [{ loggedAt: "asc" }, { id: "asc" }],
      select: { id: true, ...LOAD_SELECT },
    }),
    trainingHistory(db, characterId),
  ]);
  const loadInput = await loadInputs(db, logs.map((l) => l.activity.activityGroup));
  const levels = await levelsAtStart(db, characterId, gameDate, answers);
  const profile = trainingOn(answers, gameDate);
  return {
    levels,
    profile,
    logs: logs.map((l) => ({
      id: l.id,
      attribute: l.attribute,
      load: logLoad(loadInput(l)),
    })),
    optimal: poolOptimalLoads(levels, profile, gameDate),
  };
}

/**
 * What each of a game date's logs added to its attribute, from `loadDayPools`. `settledThrough` is
 * the last day whose losses the player has seen, so the totals match the character sheet.
 */
export async function loadLogCredits(
  db: Db,
  characterId: string,
  gameDate: GameDate,
  day: Pick<Awaited<ReturnType<typeof loadDayPools>>, "logs" | "levels" | "profile">,
  settledThrough: GameDate | null,
): Promise<Map<string, LogCredit>> {
  const saved = await savedCredit(db, characterId, gameDate);
  return logCredits({
    ...day,
    gameDate,
    overtrained: await strainedOn(db, characterId, previousGameDate(gameDate, saved.passedOver)),
    standing: attributeUpkeep({ ...saved, today: gameDate, settledThrough }),
  });
}

/** The room check: the pools with no room left on the player's current game date. */
export async function fullPoolsToday(db: Db, characterId: string, now: Date): Promise<Set<LoadPool>> {
  const character = await db.character.findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT });
  const { logs, optimal } = await loadDayPools(db, characterId, dayState(character, now).gameDate);
  return fullPools(logs, optimal);
}

/** The attributes a game date strained past their limit, from its saved credit. */
async function strainedOn(db: Db, characterId: string, gameDate: GameDate): Promise<StrainAttribute[]> {
  const saved = await db.attributeCredit.findMany({
    where: { characterId, gameDate: gameDateToDb(gameDate), strain: { gt: 0 } },
    select: { attribute: true, strain: true },
  });
  if (saved.length === 0) return [];
  const limits = await strainLimitsOn(db, characterId, gameDate);
  return OVERTRAINING.attributes.filter((a) => saved.some((s) => s.attribute === a && isStrained(s.strain, limits[a])));
}

/**
 * Works out `gameDate`'s attribute credit again from its logs, then every later day's from
 * the loads already saved. A day that strained an attribute cuts what the next one earns it
 * (Overtrained), so changing one day also changes the day after. Runs in the caller's transaction, with the character row locked
 * and the day's logs saved. Returns an event for each attribute that went up a level.
 *
 * A character still waiting for its backfill is left alone: the backfill, which comes with
 * the next sheet load, credits all of its days, this one included. `at` is what the player sees now
 * (upkeepMoment), for the events.
 */
export async function creditAttributes(
  tx: Tx,
  characterId: string,
  gameDate: GameDate,
  at: { today: GameDate; settledThrough: GameDate | null },
): Promise<GameEvent[]> {
  const { attributesBackfilledAt } = await tx.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { attributesBackfilledAt: true },
  });
  if (attributesBackfilledAt === null) return [];

  const from = { characterId, gameDate: { gte: gameDateToDb(gameDate) } };
  const [loads, saved, { pointsBefore, credits: earlier, startsOn, passedOver }, answers, before] = await Promise.all([
    loadsFromLogs(tx, characterId, gameDate),
    tx.attributeCredit.findMany({ where: from }),
    savedCredit(tx, characterId, gameDate),
    trainingHistory(tx, characterId),
    loadAttributeUpkeep(tx, characterId, at),
  ]);
  if (loads.length === 0 && saved.length === 0) return [];

  const savedDays = saved.map((c) => ({ ...c, attribute: c.attribute as BuiltAttribute, gameDate: gameDateFromDb(c.gameDate) }));
  const later = savedDays
    .filter((c) => c.gameDate > gameDate)
    .map(({ attribute, gameDate, load, strain }) => ({ attribute, gameDate, load, strain }));
  const dayBefore = previousGameDate(gameDate, passedOver);
  const strainedBefore = await strainedOn(tx, characterId, dayBefore);
  const { credits } = creditDays({
    pointsBefore,
    earlier,
    upkeepStartsOn: startsOn,
    loads: [...loads, ...later],
    answers,
    passedOver,
    strainedBefore: { gameDate: dayBefore, attributes: strainedBefore },
  });

  await tx.attributeCredit.deleteMany({ where: from });
  await tx.attributeCredit.createMany({
    data: credits.map((c) => ({ ...c, characterId, gameDate: gameDateToDb(c.gameDate) })),
  });

  const after = await loadAttributeUpkeep(tx, characterId, at);
  return attributeLevelUps(before, after).map(({ attribute, from, to, restored }) => {
    const { name } = ATTRIBUTE_INFO[attribute];
    return restored ? { type: "ATTRIBUTE_RESTORED", name, to } : { type: "ATTRIBUTE_LEVEL_UP", name, from, to };
  });
}

/**
 * Credits every past day of a character that existed before R5.3, once, in order. Returns
 * one event for the whole backfill, or none when no log builds an attribute.
 */
export async function backfillAttributes(characterId: string, now: Date): Promise<GameEvent[]> {
  return prisma.$transaction(async (tx): Promise<GameEvent[]> => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`;
    // Read again under the lock: another request may have done this already.
    const { attributesBackfilledAt } = await tx.character.findUniqueOrThrow({
      where: { id: characterId },
      select: { attributesBackfilledAt: true },
    });
    if (attributesBackfilledAt !== null) return [];

    const [loads, answers, passedOver] = await Promise.all([
      loadsFromLogs(tx, characterId),
      trainingHistory(tx, characterId),
      allPassedOverDates(tx, characterId),
    ]);
    const { credits, pointsAfter } = creditDays({ pointsBefore: NO_POINTS, loads, answers, passedOver });
    await tx.attributeCredit.createMany({
      data: credits.map((c) => ({ ...c, characterId, gameDate: gameDateToDb(c.gameDate) })),
    });
    await tx.character.update({ where: { id: characterId }, data: { attributesBackfilledAt: now } });
    if (credits.length === 0) return [];
    return [
      {
        type: "ATTRIBUTES_BACKFILLED",
        attributes: BUILT_ATTRIBUTES.filter((a) => pointsAfter[a] > 0).map((a) => ({
          name: ATTRIBUTE_INFO[a].name,
          level: attributeProgress(pointsAfter[a]).level,
        })),
      },
    ];
  }, TRANSACTION_OPTIONS);
}

const MINUTES_PER: Record<string, number> = { MINUTES: 1, HOURS: 60 };

/** The six attributes on the character sheet, with what their logs of the last 30 days add up to. */
export async function loadAttributesView(
  db: Db,
  characterId: string,
  at: { today: GameDate; settledThrough: GameDate | null },
): Promise<AttributeView[]> {
  const { today } = at;
  const recentFrom = shiftGameDate(today, 1 - ATTRIBUTE_RECENT_DAYS);
  const [now, before, answers, logs] = await Promise.all([
    loadAttributeUpkeep(db, characterId, at),
    loadAttributeUpkeep(db, characterId, { today: recentFrom, settledThrough: null }, recentFrom),
    trainingHistory(db, characterId),
    db.activityLog.findMany({
      where: { characterId, deletedAt: null, gameDate: { gte: gameDateToDb(recentFrom) } },
      select: { amount: true, attribute: true, activity: { select: { unit: true } } },
    }),
  ]);
  const profile = trainingOn(answers, today);

  return BUILT_ATTRIBUTES.map((attribute) => {
    const { total, best } = now[attribute];
    const progress = attributeProgress(total);
    const recent = logs.filter((l) => l.attribute === attribute);
    const levelBefore = attributeProgress(before[attribute].total).level;
    const timed = recent.filter((l) => l.activity.unit in MINUTES_PER);
    return {
      code: attribute,
      ...ATTRIBUTE_INFO[attribute],
      level: progress.level,
      pointsIntoLevel: progress.pointsIntoLevel,
      pointsForNextLevel: progress.pointsForNextLevel,
      sessionsToNextLevel: sessionsToNextLevel(progress, optimalLoad(attribute, progress.level, profile), best - total),
      upkeep: upkeepView(now[attribute], (points) => attributeProgress(points).level),
      recent: {
        days: ATTRIBUTE_RECENT_DAYS,
        logs: recent.length,
        minutes: timed.reduce((sum, l) => sum + l.amount * MINUTES_PER[l.activity.unit], 0),
        allTimed: timed.length === recent.length,
        upFrom: progress.level > levelBefore ? levelBefore : null,
      },
    };
  });
}
