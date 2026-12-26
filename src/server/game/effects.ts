// Buffs and debuffs (docs/BUFFS_DEBUFFS.md; docs/ATTRIBUTES.md, Overtraining and Intensity
// Scores). Effects aren't added up as they happen: they're worked out from the logs each time,
// so editing or deleting a log changes them too.
//
// Missed Day Entry logs earn no effects (logEarnsEffects) and aren't changed by any, so never
// ask for the effects of one.

import {
  ageMultiplier,
  optimalLoad,
  settle,
  type AttributeLevels,
  type TrainingProfile,
} from "./attributes";
import {
  EFFECT_RULES,
  EFFECTS,
  OVERTRAINING,
  type AchievementCategory,
  type Attribute,
  type EffectCode,
  type EffectDefinition,
  type SleepRating,
  type StrainAttribute,
} from "./config";
import type { GameDate } from "./gameDay";

const HOUR_MS = 60 * 60 * 1000;

/** One effect an activity version can earn, from the catalog's effect_rule column. */
export type EffectRule = {
  effect: EffectCode;
  /** The least amount one log needs, or null. */
  min: number | null;
  /** The least amount a game day's logs that name the effect need together, or null. */
  dailyMin: number | null;
};

/** One log, as the effects see it. */
export type EffectLog = {
  id: string;
  gameDate: GameDate;
  loggedAt: Date;
  amount: number;
  effectRules: readonly EffectRule[];
  /** What it built when it was logged, its load (logLoad) and its version's intensity_score. */
  attribute: Attribute;
  load: number;
  intensityScore: number;
  /** See logEarnsEffects. A log that doesn't counts toward no buff, daily total or strain. */
  earnsEffects: boolean;
};

/** Whether a log can earn effects. `level` is the character's level before the log. */
export function logEarnsEffects(log: { level: number; missedDayEntry: boolean }): boolean {
  return log.level >= EFFECT_RULES.fromLevel && !log.missedDayEntry;
}

// ---------------------------------------------------------------------------
// Strain
// ---------------------------------------------------------------------------

/** The strain that makes a day Overtrained, for each attribute it's measured for. */
export type StrainLimits = Readonly<Record<StrainAttribute, number>>;

/**
 * The strain limits of a game date: 3 times each attribute's optimal load, after the personal
 * adjustments. `levels` are the levels each attribute had at the start of that day.
 */
export function strainLimits(levels: AttributeLevels, profile: TrainingProfile, gameDate: GameDate): StrainLimits {
  const limit = (a: StrainAttribute) =>
    settle(OVERTRAINING.strainLimit * optimalLoad(a, levels[a], profile) * ageMultiplier(a, profile, gameDate));
  return { STR: limit("STR"), END: limit("END"), DEX: limit("DEX") };
}

/** How hard a log was on the body: its load, scaled by how intense its version is. */
export function logStrain(log: { load: number; intensityScore: number }): number {
  return (log.load * log.intensityScore) / OVERTRAINING.faceValueScore;
}

/** The attributes a day's logs strained past their limit. Any at all means Overtrained. */
export function strainedAttributes(
  dayLogs: readonly Pick<EffectLog, "attribute" | "load" | "intensityScore">[],
  limits: StrainLimits,
): StrainAttribute[] {
  return OVERTRAINING.attributes.filter((attribute) => {
    const strain = dayLogs.reduce((sum, log) => (log.attribute === attribute ? sum + logStrain(log) : sum), 0);
    return settle(strain) >= limits[attribute];
  });
}

/** A strained attribute's credited points for a day the player is Overtrained, after the daily credit rules. */
export function strainedCredit(points: number): number {
  return settle((points * (100 - OVERTRAINING.creditCutPercent)) / 100);
}

// ---------------------------------------------------------------------------
// What's active
// ---------------------------------------------------------------------------

export type ActiveEffect = {
  effect: EffectCode;
  percent: number;
  /** When a buff that runs by the clock ends. Null: it ends with the game date it was asked for. */
  endsAt: Date | null;
  /** The logs that earned it. Empty for Well Rested, which comes from the check-in. */
  earnedBy: string[];
  /** The attributes Overtrained strained. Empty for every other effect. */
  strained: StrainAttribute[];
};

/** A moment to work the effects out for. */
export type EffectMoment = {
  at: Date;
  /** The game date it counts for: a late-night log's can be the day before. */
  gameDate: GameDate;
  /**
   * The log being rewarded, or the one completing the quest being rewarded. Only logs made
   * before it count, so a log never boosts itself. Null for what's active now.
   */
  logId: string | null;
};

/** The logs that earned each effect on one game date, for the effects its logs did earn. */
function earnedOn(gameDate: GameDate, logs: readonly EffectLog[]): Map<EffectCode, EffectLog[]> {
  const earned = new Map<EffectCode, EffectLog[]>();
  const soFar = new Map<EffectCode, EffectLog[]>();
  for (const log of logs) {
    if (log.gameDate !== gameDate || !log.earnsEffects) continue;
    for (const { effect, min, dailyMin } of log.effectRules) {
      if (dailyMin === null) {
        // The latest log to earn it starts it again.
        if (log.amount >= (min ?? 0)) earned.set(effect, [log]);
        continue;
      }
      const together = [...(soFar.get(effect) ?? []), log];
      soFar.set(effect, together);
      if (settle(together.reduce((sum, l) => sum + l.amount, 0)) >= dailyMin) earned.set(effect, together);
    }
  }
  return earned;
}

/**
 * The buffs and debuffs active at a moment, in the order the doc lists them.
 * - `logs`: the game date's logs and the day before's, in the order they were made, without
 *   deleted ones. Logs of other dates are ignored.
 * - `dayBefore`: the game date before the moment's, which its debuffs come from.
 * - `sleepRating`: the game date's check-in as it was at that moment, or null for none yet.
 * - `limits`: the strain limits of the day before.
 *
 * A log that counts for the day before (a late-night yes) uses that day's effects, so it never
 * gets a buff earned for the new day. A buff that runs by the clock carries on into the new day.
 */
export function activeEffects(params: {
  moment: EffectMoment;
  logs: readonly EffectLog[];
  dayBefore: GameDate;
  sleepRating: SleepRating | null;
  limits: StrainLimits;
}): ActiveEffect[] {
  const { moment, dayBefore, sleepRating } = params;
  let logs = params.logs;
  if (moment.logId !== null) {
    const index = logs.findIndex((l) => l.id === moment.logId);
    if (index < 0) throw new Error("The log being rewarded isn't one of the logs given");
    logs = logs.slice(0, index);
  }
  const today = earnedOn(moment.gameDate, logs);
  const yesterday = earnedOn(dayBefore, logs);
  const strainLogs = logs.filter((l) => l.gameDate === dayBefore && l.earnsEffects);
  const strained = strainedAttributes(strainLogs, params.limits);

  const active: ActiveEffect[] = [];
  for (const [effect, definition] of Object.entries(EFFECTS) as [EffectCode, EffectDefinition][]) {
    const { percent, lasts, earnedBy } = definition;
    const add = (amount: number, from: readonly EffectLog[], more: Partial<ActiveEffect> = {}) =>
      active.push({ effect, percent: amount, endsAt: null, earnedBy: from.map((l) => l.id), strained: [], ...more });

    if (typeof percent !== "number") {
      if (sleepRating !== null && percent[sleepRating] > 0) add(percent[sleepRating], []);
    } else if (earnedBy === "STRAIN") {
      if (strained.length > 0) {
        add(percent, strainLogs.filter((l) => (strained as readonly Attribute[]).includes(l.attribute)), { strained });
      }
    } else if (lasts === "REST_OF_DAY" || lasts === "NEXT_DAY") {
      const from = (lasts === "NEXT_DAY" ? yesterday : today).get(effect);
      if (from) add(percent, from);
    } else {
      // Whichever of the two days' logs earned it last sets when it ends.
      const from = [today.get(effect), yesterday.get(effect)]
        .filter((l) => l !== undefined)
        .sort((a, b) => b[b.length - 1].loggedAt.getTime() - a[a.length - 1].loggedAt.getTime())[0];
      if (!from) continue;
      const endsAt = new Date(from[from.length - 1].loggedAt.getTime() + lasts.hours * HOUR_MS);
      if (moment.at < endsAt) add(percent, from, { endsAt });
    }
  }
  return active;
}

// ---------------------------------------------------------------------------
// Strength
// ---------------------------------------------------------------------------

/** The XP an effect might change: character XP, or one skill's mastery XP. */
export type XpTarget = "CHARACTER" | { skillName: string; category: AchievementCategory };

function changes(effect: EffectCode, target: XpTarget): boolean {
  const { scope }: EffectDefinition = EFFECTS[effect];
  if ("everything" in scope) return true;
  if (target === "CHARACTER") return false;
  return "skills" in scope ? scope.skills.includes(target.skillName) : scope.categories.includes(target.category);
}

/**
 * What the active effects multiply quest or log XP by: buffs added up to at most 25%, then
 * debuffs taken off. Multiply it with what diminishing returns leave and round once
 * (reducedXp), before the daily limits. Achievements and the check-in never use it.
 */
export function effectMultiplier(active: readonly Pick<ActiveEffect, "effect" | "percent">[], target: XpTarget): number {
  const total = (kind: EffectDefinition["kind"]) =>
    active.reduce((sum, e) => (EFFECTS[e.effect].kind === kind && changes(e.effect, target) ? sum + e.percent : sum), 0);
  return (100 + Math.min(total("BUFF"), EFFECT_RULES.maxBuffPercent) - total("DEBUFF")) / 100;
}
