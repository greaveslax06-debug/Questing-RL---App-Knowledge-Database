// Attributes and load pools (docs/ATTRIBUTES.md; docs/QUEST_SYSTEM.md, Diminishing
// Returns). Load is how much work a log was. An attribute turns a day's load into credited
// points; a pool adds up the load of the attributes that tire the same body or mind, and
// tells when the player has done enough of it for the day.

import type { TrainingFrequency } from "@/lib/intake";
import {
  ATTRIBUTE_RULES,
  BUILT_ATTRIBUTES,
  DIMINISHING_RETURNS,
  LOAD_POOLS,
  OVERTRAINING,
  SKILL_UPKEEP,
  type Attribute,
  type BuiltAttribute,
  type LoadPool,
  type StrainAttribute,
} from "./config";
import { previousGameDate, type GameDate } from "./gameDay";
import { followUpkeep, recovered, type FadeRules, type Upkeep } from "./upkeep";

/** The intake answers that counted on a game date. Null when the player hadn't answered yet. */
export type TrainingProfile = {
  birthYear: number;
  strengthFrequency: TrainingFrequency;
  cardioFrequency: TrainingFrequency;
} | null;

export type AttributeLevels = Readonly<Record<BuiltAttribute, number>>;

/**
 * Amounts are divided and added up, so ten 3-minute walks come to 0.9999999999999999 of a
 * 30-minute one. Rounding that away keeps a day that reached a limit from falling just short. Only for results and for
 * comparing with a limit, never partway through a calculation.
 */
export function settle(value: number): number {
  return Math.round(value * 1e9) / 1e9;
}

/** The value of the last step whose start isn't past `value`. */
function stepAt<T>(steps: readonly T[], startOf: (step: T) => number, value: number): T {
  return steps.filter((step) => startOf(step) <= value).at(-1) ?? steps[0];
}

type Bands = readonly { upTo: number; share: number }[];

/** Adds up each band's share over the stretch from `from` to `to`. */
function bandTotal(bands: Bands, from: number, to: number): number {
  let total = 0;
  let start = 0;
  for (const { upTo, share } of bands) {
    const covered = Math.min(to, upTo) - Math.max(from, start);
    if (covered > 0) total += covered * share;
    start = upTo;
  }
  return total;
}

// ---------------------------------------------------------------------------
// Load
// ---------------------------------------------------------------------------

/** What a log's load is worked out from. */
export type LoadInput = {
  attributePoints: number;
  amount: number;
  defaultAmount: number;
  /** The next heavier version, when the amount picks the version (nextVersion in versions.ts). */
  next?: { attributePoints: number; defaultAmount: number } | null;
};

/**
 * A log's load: its version's attribute points, scaled by how much of a default session it was.
 * Below the next version's default it never passes that version's default session, so doing
 * more never counts for less: 29 push-ups and 30 both have a load of 2.
 */
export function logLoad({ attributePoints, amount, defaultAmount, next }: LoadInput): number {
  const load = (attributePoints * amount) / defaultAmount;
  return next && amount < next.defaultAmount ? Math.min(load, next.attributePoints) : load;
}

/** The optimal load an attribute's own level gives. */
function levelOptimalLoad(level: number): number {
  return stepAt(ATTRIBUTE_RULES.optimalLoads, (b) => b.fromLevel, level).load;
}

/** The optimal load a player who already trains starts with, from how often they train. */
function startingOptimalLoad(attribute: BuiltAttribute, profile: TrainingProfile): number {
  if (!profile || (attribute !== "STR" && attribute !== "END")) return 0;
  return ATTRIBUTE_RULES.startingLoads[profile[ATTRIBUTE_RULES.startingLoadAnswers[attribute]]];
}

/**
 * The load of one well-paced day: the player's starting optimal load until the attribute's
 * own level gives a higher one. Credited points use this, without the age adjustment.
 */
export function optimalLoad(attribute: BuiltAttribute, level: number, profile: TrainingProfile): number {
  return Math.max(levelOptimalLoad(level), startingOptimalLoad(attribute, profile));
}

/**
 * What age multiplies the optimal load by when measuring a day: 1 for the mental
 * attributes or without answers. Only the birth year is known, so age is the year's.
 */
export function ageMultiplier(attribute: BuiltAttribute, profile: TrainingProfile, gameDate: GameDate): number {
  if (!profile || !(ATTRIBUTE_RULES.ageAdjusted as readonly Attribute[]).includes(attribute)) return 1;
  const age = Number(gameDate.slice(0, 4)) - profile.birthYear;
  return stepAt(ATTRIBUTE_RULES.ageMultipliers, (b) => b.fromAge, age).multiplier;
}

// ---------------------------------------------------------------------------
// Daily credit and attribute levels
// ---------------------------------------------------------------------------

/**
 * The points one day's load earns an attribute: full credit up to the optimal load, less
 * past it and nothing past three times it, plus the Well-Paced bonus for stopping in time.
 */
export function dayCredit(params: { load: number; optimalLoad: number; ageMultiplier: number }): {
  points: number;
  wellPaced: boolean;
} {
  const { creditBands, wellPaced: pace } = ATTRIBUTE_RULES;
  const ratio = params.load / (params.optimalLoad * params.ageMultiplier);
  const wellPaced = settle(ratio) >= pace.from && settle(ratio) <= pace.to;
  const credit = bandTotal(creditBands, 0, ratio) + (wellPaced ? pace.bonus : 0);
  return { points: settle(params.optimalLoad * credit), wellPaced };
}

/** Points to go from level L to L + 1. */
function attributeLevelCost(level: number): number {
  const { perLevel, base } = ATTRIBUTE_RULES.levelCost;
  return (perLevel * level + base) * levelOptimalLoad(level);
}

/** Total points at which each level is reached, indexed by level (index 0 unused). */
const LEVEL_TOTALS: readonly number[] = (() => {
  const totals = [0, 0];
  for (let level = 2; level <= ATTRIBUTE_RULES.maxLevel; level++) {
    totals[level] = totals[level - 1] + attributeLevelCost(level - 1);
  }
  return totals;
})();

/** Total credited points needed to reach a level. */
export function attributePointsForLevel(level: number): number {
  return LEVEL_TOTALS[Math.min(Math.max(level, 1), ATTRIBUTE_RULES.maxLevel)];
}

export type AttributeProgress = {
  level: number;
  points: number;
  pointsIntoLevel: number;
  /** Points the next level costs, or null at the top level. */
  pointsForNextLevel: number | null;
};

/** An attribute's level, 1 to 20, from its total credited points. Every attribute starts at 1. */
export function attributeProgress(totalPoints: number): AttributeProgress {
  const points = settle(Math.max(0, totalPoints));
  let level = 1;
  while (level < ATTRIBUTE_RULES.maxLevel && points >= LEVEL_TOTALS[level + 1]) level++;
  return {
    level,
    points,
    pointsIntoLevel: settle(points - LEVEL_TOTALS[level]),
    pointsForNextLevel: level === ATTRIBUTE_RULES.maxLevel ? null : LEVEL_TOTALS[level + 1] - LEVEL_TOTALS[level],
  };
}

/**
 * "Strength 4 in about 3 sessions": the points still needed ÷ what one session at the
 * optimal load earns, to the nearest session and at least 1. Null at the top level. `missing` is
 * how far it has faded below its best, which comes back faster.
 */
export function sessionsToNextLevel(progress: AttributeProgress, optimalLoad: number, missing = 0): number | null {
  if (progress.pointsForNextLevel === null) return null;
  const perSession = dayCredit({ load: optimalLoad, optimalLoad, ageMultiplier: 1 }).points;
  const needed = progress.pointsForNextLevel - progress.pointsIntoLevel;
  const faster = Math.min(needed, missing);
  return Math.max(1, Math.round((faster / SKILL_UPKEEP.recoveryRate + needed - faster) / perSession));
}

// ---------------------------------------------------------------------------
// Strain
// ---------------------------------------------------------------------------

/** The strain that makes a day Overtrained, for each attribute it's measured for. */
export type StrainLimits = Readonly<Record<StrainAttribute, number>>;

function strainLimit(optimalLoad: number, ageMultiplier: number): number {
  return settle(OVERTRAINING.strainLimit * optimalLoad * ageMultiplier);
}

/**
 * The strain limits of a game date: 3 times each attribute's optimal load, after the personal
 * adjustments. `levels` are the levels each attribute had at the start of that day.
 */
export function strainLimits(levels: AttributeLevels, profile: TrainingProfile, gameDate: GameDate): StrainLimits {
  const limit = (a: StrainAttribute) =>
    strainLimit(optimalLoad(a, levels[a], profile), ageMultiplier(a, profile, gameDate));
  return { STR: limit("STR"), END: limit("END"), DEX: limit("DEX") };
}

/** How hard a log was on the body: its load, scaled by how intense its version is. */
export function logStrain(log: { load: number; intensityScore: number }): number {
  return (log.load * log.intensityScore) / OVERTRAINING.faceValueScore;
}

/** Whether a day's strain for an attribute reached its limit. */
export function isStrained(strain: number, limit: number): boolean {
  return settle(strain) >= limit;
}

/** The attributes a day's logs strained past their limit. Any at all means Overtrained. */
export function strainedAttributes(
  dayLogs: readonly { attribute: Attribute; load: number; intensityScore: number }[],
  limits: StrainLimits,
): StrainAttribute[] {
  return OVERTRAINING.attributes.filter((attribute) => {
    const strain = dayLogs.reduce((sum, log) => (log.attribute === attribute ? sum + logStrain(log) : sum), 0);
    return isStrained(strain, limits[attribute]);
  });
}

/** A strained attribute's credited points for a day the player is Overtrained, after the daily credit rules. */
export function strainedCredit(points: number): number {
  return settle((points * (100 - OVERTRAINING.creditCutPercent)) / 100);
}

/** What a day's load earns an attribute, less when the player is Overtrained in it. */
function creditedPoints(params: { load: number; optimalLoad: number; ageMultiplier: number; overtrained: boolean }): number {
  const { points } = dayCredit(params);
  return params.overtrained ? strainedCredit(points) : points;
}

// ---------------------------------------------------------------------------
// Crediting a run of days
// ---------------------------------------------------------------------------

/** An attribute's total load on one game date. */
export type DayLoad = {
  gameDate: GameDate;
  attribute: BuiltAttribute;
  load: number;
  /** Its strain, from the logs that can earn effects. Always 0 for the mental attributes. */
  strain: number;
};

export type DayCredit = DayLoad & { points: number };

/** Training answers and the game date they count from. */
export type DatedTraining = { fromGameDate: GameDate; profile: NonNullable<TrainingProfile> };

export type AttributePoints = Readonly<Record<BuiltAttribute, number>>;

export const NO_POINTS: AttributePoints = { STR: 0, END: 0, DEX: 0, KNO: 0, FOC: 0, CHA: 0 };

/**
 * Adds up logs into one load, and one strain, per attribute and game date. Vitality is on hold, so its
 * activities are left out.
 */
export function dayLoads(
  logs: readonly ({
    gameDate: GameDate;
    attribute: Attribute;
    intensityScore: number;
    /** See logEarnsEffects in effects.ts. */
    earnsEffects: boolean;
  } & LoadInput)[],
): DayLoad[] {
  const loads = new Map<string, DayLoad>();
  for (const log of logs) {
    const { gameDate, attribute } = log;
    if (attribute === "VIT") continue;
    const key = `${gameDate} ${attribute}`;
    const day = loads.get(key) ?? { gameDate, attribute, load: 0, strain: 0 };
    const load = logLoad(log);
    const strains = log.earnsEffects && (OVERTRAINING.attributes as readonly Attribute[]).includes(attribute);
    loads.set(key, {
      ...day,
      load: day.load + load,
      strain: day.strain + (strains ? logStrain({ load, intensityScore: log.intensityScore }) : 0),
    });
  }
  return [...loads.values()].map((day) => ({ ...day, load: settle(day.load), strain: settle(day.strain) }));
}

/** The answers that counted on a game date: the latest given on it or before. */
export function trainingOn(answers: readonly DatedTraining[], gameDate: GameDate): TrainingProfile {
  return answers.reduce<DatedTraining | null>(
    (latest, a) => (a.fromGameDate <= gameDate && (!latest || a.fromGameDate > latest.fromGameDate) ? a : latest),
    null,
  )?.profile ?? null;
}

/**
 * Credits days in order, whatever order they're given in. Each day's optimal load comes from
 * the level the attribute had at the start of that day, so changing one day can change the
 * ones after it: credit those again too. `pointsBefore` is each attribute's total from the
 * days before the first one given.
 *
 * A day that strained an attribute past its limit makes the next one Overtrained, which cuts
 * that attribute's points (docs/BUFFS_DEBUFFS.md). `strainedBefore` is what the day before the
 * first one given strained, and `passedOver` the dates a time zone change skipped.
 *
 * From `upkeepStartsOn` an attribute can fade, which lowers the level a day starts with. The points
 * credited here are before any doubling, and `pointsAfter` is what they come to. `earlier` is the
 * saved credit of the days between the ones in `pointsBefore` and the first one given.
 */
export function creditDays(params: {
  pointsBefore: AttributePoints;
  loads: readonly DayLoad[];
  answers: readonly DatedTraining[];
  passedOver: readonly GameDate[];
  strainedBefore?: { gameDate: GameDate; attributes: readonly StrainAttribute[] };
  upkeepStartsOn?: GameDate | null;
  earlier?: readonly DayCredit[];
}): { credits: DayCredit[]; pointsAfter: AttributePoints } {
  const totals = followAttributes({
    pointsBefore: params.pointsBefore,
    startsOn: params.upkeepStartsOn ?? null,
    passedOver: params.passedOver,
    settledThrough: null,
  });
  for (const day of params.earlier ?? []) totals[day.attribute].earn(day.gameDate, day.points, true);
  const { strainedBefore } = params;
  const strained = new Set(strainedBefore?.attributes.map((a) => `${strainedBefore.gameDate} ${a}`));
  const inOrder = params.loads.filter((d) => d.load > 0).sort((a, b) => a.gameDate.localeCompare(b.gameDate));
  const credits = inOrder.map((day) => {
    const profile = trainingOn(params.answers, day.gameDate);
    totals[day.attribute].advance(day.gameDate);
    const optimal = optimalLoad(day.attribute, attributeProgress(totals[day.attribute].total()).level, profile);
    const age = ageMultiplier(day.attribute, profile, day.gameDate);
    const overtrained = strained.has(`${previousGameDate(day.gameDate, params.passedOver)} ${day.attribute}`);
    const points = creditedPoints({ load: day.load, optimalLoad: optimal, ageMultiplier: age, overtrained });
    // Mental attributes have no strain, so they never get here.
    if (day.strain > 0 && isStrained(day.strain, strainLimit(optimal, age))) strained.add(`${day.gameDate} ${day.attribute}`);
    totals[day.attribute].earn(day.gameDate, points, true);
    return { ...day, points };
  });
  return { credits, pointsAfter: forEachAttribute((a) => totals[a].total()) };
}

function forEachAttribute<T>(value: (attribute: BuiltAttribute) => T): Record<BuiltAttribute, T> {
  return Object.fromEntries(BUILT_ATTRIBUTES.map((a) => [a, value(a)])) as Record<BuiltAttribute, T>;
}

type UpkeepDates = Pick<FadeRules, "startsOn" | "passedOver" | "settledThrough">;

/** Each attribute's points as the days go by, with fading. */
function followAttributes({ pointsBefore, ...dates }: { pointsBefore: AttributePoints } & UpkeepDates) {
  return forEachAttribute((a) =>
    followUpkeep(pointsBefore[a], {
      ...dates,
      stays: null,
      lossPercent: a === "KNO" ? SKILL_UPKEEP.knowledgeLossPercent : SKILL_UPKEEP.lossPercent,
      whole: false,
    }),
  );
}

export type AttributeUpkeep = Readonly<Record<BuiltAttribute, Upkeep>>;

/** Where each attribute stands on `today`, from its credited days. `credits` are in order. */
export function attributeUpkeep(
  params: { pointsBefore: AttributePoints; credits: readonly DayCredit[]; today: GameDate } & UpkeepDates,
): AttributeUpkeep {
  const totals = followAttributes(params);
  for (const day of params.credits) totals[day.attribute].earn(day.gameDate, day.points, true);
  return forEachAttribute((a) => totals[a].on(params.today));
}

/** What one log added to its attribute, and the attribute's total points right after it. */
export type LogCredit = { added: number; total: number };

/**
 * The credits of a past day that was just added to, moved so each attribute ends where it stands
 * now (`standing`): the player already had what the days after it built.
 */
export function creditsEndingAt(
  credits: ReadonlyMap<string, LogCredit>,
  logs: readonly Pick<LoadLog, "id" | "attribute">[],
  standing: Readonly<Record<BuiltAttribute, Pick<Upkeep, "total">>>,
): Map<string, LogCredit> {
  const end = new Map<string, number>();
  for (const l of logs) {
    const credit = credits.get(l.id);
    if (credit) end.set(l.attribute, Math.max(end.get(l.attribute) ?? 0, credit.total));
  }
  return new Map(
    logs.flatMap((l): [string, LogCredit][] => {
      const credit = credits.get(l.id);
      if (!credit) return [];
      const now = standing[l.attribute as BuiltAttribute].total;
      return [[l.id, { added: credit.added, total: settle(Math.max(credit.added, credit.total + now - end.get(l.attribute)!)) }]];
    }),
  );
}

/**
 * Splits a day's credit over its logs, in the order they were logged: each log's share is what the
 * day came to with it, less what it came to without it (R11.2). So a second session adds less, and
 * the shares are what the attribute really gained, doubling included. A log that only used up the
 * Well-Paced bonus adds nothing. `standing` is where each attribute stood as the day began.
 */
export function logCredits(params: {
  logs: readonly LoadLog[];
  levels: AttributeLevels;
  profile: TrainingProfile;
  gameDate: GameDate;
  /** The attributes the day before strained. */
  overtrained: readonly StrainAttribute[];
  standing: Readonly<Record<BuiltAttribute, Pick<Upkeep, "total" | "best">>>;
}): Map<string, LogCredit> {
  const { levels, profile, gameDate, standing } = params;
  const loads = new Map<BuiltAttribute, number>();
  const credits = new Map<string, LogCredit>();
  for (const { id, attribute, load } of params.logs) {
    if (attribute === "VIT") continue;
    const { total, best } = standing[attribute];
    const totalAt = (dayLoad: number) => {
      const points = creditedPoints({
        load: settle(dayLoad),
        optimalLoad: optimalLoad(attribute, levels[attribute], profile),
        ageMultiplier: ageMultiplier(attribute, profile, gameDate),
        overtrained: (params.overtrained as readonly Attribute[]).includes(attribute),
      });
      return total + recovered(points, Math.max(0, best - total), false);
    };
    const before = loads.get(attribute) ?? 0;
    loads.set(attribute, before + load);
    const after = totalAt(before + load);
    credits.set(id, { added: settle(Math.max(0, after - totalAt(before))), total: settle(after) });
  }
  return credits;
}

export type AttributeChange = { attribute: BuiltAttribute; from: number; to: number; restored: boolean };

/**
 * The attributes whose level went up, in the usual attribute order. One that had faded and is only
 * back to a level it had before is `restored`.
 */
export function attributeLevelUps(before: AttributeUpkeep, after: AttributeUpkeep): AttributeChange[] {
  return BUILT_ATTRIBUTES.map((attribute) => {
    const best = attributeProgress(before[attribute].best).level;
    const from = attributeProgress(before[attribute].total).level;
    const to = attributeProgress(after[attribute].total).level;
    return { attribute, from: to > best ? best : from, to, restored: to <= best };
  }).filter((change) => change.to > change.from);
}

// ---------------------------------------------------------------------------
// Load pools
// ---------------------------------------------------------------------------

export const LOAD_POOL_NAMES = Object.keys(LOAD_POOLS) as LoadPool[];

/** The pool an activity draws on, from its attribute. */
export function poolOf(attribute: Attribute): LoadPool {
  const pool = LOAD_POOL_NAMES.find((name) => (LOAD_POOLS[name].attributes as readonly Attribute[]).includes(attribute));
  if (!pool) throw new Error(`No load pool holds ${attribute}`);
  return pool;
}

/** A pool's optimal load for a day, or null for a pool that never fills. */
export type PoolOptimalLoads = Readonly<Record<LoadPool, number | null>>;

/**
 * Each pool's optimal load on a game date: the highest among its attributes, after the
 * personal adjustments (training frequency and age). `levels` are the levels each attribute
 * had at the start of that day.
 */
export function poolOptimalLoads(levels: AttributeLevels, profile: TrainingProfile, gameDate: GameDate): PoolOptimalLoads {
  const highest = (attributes: readonly BuiltAttribute[]) =>
    Math.max(...attributes.map((a) => optimalLoad(a, levels[a], profile) * ageMultiplier(a, profile, gameDate)));
  return {
    PHYSICAL: highest(LOAD_POOLS.PHYSICAL.attributes),
    MENTAL: highest(LOAD_POOLS.MENTAL.attributes),
    RECOVERY: null,
  };
}

/** One of a day's logs, as the pools see it. */
export type LoadLog = { id: string; attribute: Attribute; load: number };

/** A game date's logs, in the order they count, and what fills each pool on it. */
export type DayPools = { logs: readonly LoadLog[]; optimal: PoolOptimalLoads };

/**
 * How full a pool is from these logs: 1 is its optimal load for the day. A pool that never
 * fills is always 0.
 */
export function poolFill(pool: LoadPool, logs: readonly LoadLog[], optimal: PoolOptimalLoads): number {
  const limit = optimal[pool];
  if (limit === null) return 0;
  const load = logs.reduce((sum, log) => (poolOf(log.attribute) === pool ? sum + log.load : sum), 0);
  return settle(load / limit);
}

/** The room check: pools with no room left today, which no new Standard card is dealt for. */
export function fullPools(logs: readonly LoadLog[], optimal: PoolOptimalLoads): Set<LoadPool> {
  return new Set(LOAD_POOL_NAMES.filter((pool) => poolFill(pool, logs, optimal) >= DIMINISHING_RETURNS.fullAt));
}

// ---------------------------------------------------------------------------
// Diminishing returns
// ---------------------------------------------------------------------------

/** The multiplier at one pool fill: 100% under 1, 50% under 2, 25% under 3, then 10%. */
export function fillMultiplier(fill: number): number {
  const { bands } = DIMINISHING_RETURNS;
  return (bands.find((band) => fill < band.upTo) ?? bands[bands.length - 1]).share;
}

/** XP after its multiplier, to the nearest whole number (halves go up). */
export function reducedXp(xp: number, multiplier: number): number {
  return Math.round(settle(xp * multiplier));
}

/**
 * What each log's XP is multiplied by, for a day's logs in the order they count: the
 * average of the bands the log's own load covers, so a log that takes its pool from 0.5
 * to 1.5 full gets 75%. Splitting a log covers the same bands, so its parts average the
 * same. Logs in a pool that never fills always get 100%.
 */
export function logMultipliers(logsInOrder: readonly LoadLog[], optimal: PoolOptimalLoads): Map<string, number> {
  const loads = new Map<LoadPool, number>();
  const multipliers = new Map<string, number>();
  for (const log of logsInOrder) {
    const pool = poolOf(log.attribute);
    const limit = optimal[pool];
    if (limit === null) {
      multipliers.set(log.id, 1);
      continue;
    }
    const before = loads.get(pool) ?? 0;
    const after = before + log.load;
    loads.set(pool, after);
    const from = before / limit;
    const to = after / limit;
    multipliers.set(
      log.id,
      to > from ? settle(bandTotal(DIMINISHING_RETURNS.bands, from, to) / (to - from)) : fillMultiplier(settle(from)),
    );
  }
  return multipliers;
}

/**
 * What a quest's XP is multiplied by when it completes: the band its pool is in from the
 * day's other logs. The quest's own logs are left out, so finishing it in two logs pays
 * the same as in one.
 */
export function questMultiplier(params: {
  /** The attribute of the quest's activity. */
  attribute: Attribute;
  dayLogs: readonly LoadLog[];
  /** The logs that counted toward this quest. */
  questLogIds: ReadonlySet<string>;
  optimal: PoolOptimalLoads;
}): number {
  const otherLogs = params.dayLogs.filter((log) => !params.questLogIds.has(log.id));
  return fillMultiplier(poolFill(poolOf(params.attribute), otherLogs, params.optimal));
}
