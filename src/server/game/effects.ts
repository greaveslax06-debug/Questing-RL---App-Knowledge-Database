// Buffs and debuffs (docs/BUFFS_DEBUFFS.md; docs/ATTRIBUTES.md, Overtraining and Intensity
// Scores). Effects aren't added up as they happen: they're worked out from the logs each time,
// so editing or deleting a log changes them too.
//
// A log added to a day older than yesterday earns no effects and isn't changed by any
// (addedToOlderDay). Neither is one from the old Missed Day Entry.

import { settle, strainedAttributes, type StrainLimits } from "./attributes";
import {
  ATTRIBUTE_INFO,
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
import { CATEGORY_LABELS } from "@/lib/categories";
import { hasStatusEffects } from "./slots";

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
  /** When the player finished the activity. Effects go by it (decided 12/25/2026). */
  doneAt: Date;
  loggedAt: Date;
  amount: number;
  effectRules: readonly EffectRule[];
  /** What it built when it was logged, its load (logLoad) and its version's intensity_score. */
  attribute: Attribute;
  load: number;
  intensityScore: number;
  /** See logEarnsEffects. A log that doesn't counts toward no buff, daily total or strain. */
  earnsEffects: boolean;
  /** Whether buffs and debuffs change what it pays, and what a quest it finishes pays. */
  takesEffects: boolean;
};

/** The order things were done in. Of two done at the same time, the one logged first comes first. */
export function inDoneOrder<T extends Pick<EffectLog, "id" | "doneAt" | "loggedAt">>(logs: readonly T[]): T[] {
  return [...logs].sort(
    (a, b) =>
      a.doneAt.getTime() - b.doneAt.getTime() || a.loggedAt.getTime() - b.loggedAt.getTime() || (a.id < b.id ? -1 : 1),
  );
}

/**
 * The logs as they were before one of them was added, changed or deleted, to tell whose effects
 * the change touched. `before` is the changed log as it was, or null for a new one.
 */
export function logsBeforeChange(
  logs: readonly EffectLog[],
  changedIds: readonly string[],
  before: EffectLog | null,
): EffectLog[] {
  const others = logs.filter((l) => !changedIds.includes(l.id));
  return inDoneOrder(before ? [...others, before] : others);
}

/**
 * Whether a log can earn effects. `level` is the character's level before the log, and `olderDay`
 * whether it was added to a day before yesterday (addedToOlderDay).
 */
export function logEarnsEffects(log: { level: number; olderDay: boolean }): boolean {
  return hasStatusEffects(log.level) && !log.olderDay;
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
   * The log being rewarded, or the one completing the quest being rewarded. Only what was done
   * before it counts, so a log never boosts itself. Null for everything in `logs`.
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
 * - `logs`: the game date's logs and the day before's, in the order they were done
 *   (inDoneOrder), without deleted ones. Logs of other dates are ignored.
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
  const { strained, from: strainedBy } = strainingLogs(logs, dayBefore, params.limits);

  const active: ActiveEffect[] = [];
  for (const [effect, definition] of Object.entries(EFFECTS) as [EffectCode, EffectDefinition][]) {
    const { percent, lasts, earnedBy } = definition;
    const add = (amount: number, from: readonly EffectLog[], more: Partial<ActiveEffect> = {}) =>
      active.push({ effect, percent: amount, endsAt: null, earnedBy: from.map((l) => l.id), strained: [], ...more });

    if (typeof percent !== "number") {
      if (sleepRating !== null && percent[sleepRating] > 0) add(percent[sleepRating], []);
    } else if (earnedBy === "STRAIN") {
      if (strained.length > 0) add(percent, strainedBy, { strained });
    } else if (lasts === "REST_OF_DAY" || lasts === "NEXT_DAY") {
      const from = (lasts === "NEXT_DAY" ? yesterday : today).get(effect);
      if (from) add(percent, from);
    } else {
      // Whichever of the two days' logs earned it last sets when it ends.
      const from = [today.get(effect), yesterday.get(effect)]
        .filter((l) => l !== undefined)
        .sort((a, b) => b[b.length - 1].doneAt.getTime() - a[a.length - 1].doneAt.getTime())[0];
      if (!from) continue;
      const endsAt = new Date(from[from.length - 1].doneAt.getTime() + lasts.hours * HOUR_MS);
      if (moment.at < endsAt) add(percent, from, { endsAt });
    }
  }
  return active;
}

/** The logs of a game date that strained these attributes. */
function strainingLogs(logs: readonly EffectLog[], gameDate: GameDate, limits: StrainLimits) {
  const dayLogs = logs.filter((l) => l.gameDate === gameDate && l.earnsEffects);
  const strained = strainedAttributes(dayLogs, limits);
  return { strained, from: dayLogs.filter((l) => (strained as readonly Attribute[]).includes(l.attribute)) };
}

export type EarnedEffect = { effect: EffectCode; percent: number; strained: StrainAttribute[] };

/**
 * Every buff and debuff a game date's logs and check-in earned, for its recap, even one that
 * has run out since. Its debuffs last the next day. `limits` are that date's own strain limits.
 */
export function earnedEffects(params: {
  gameDate: GameDate;
  logs: readonly EffectLog[];
  limits: StrainLimits;
  /** The date's check-in, or null for none. */
  sleepRating: SleepRating | null;
}): EarnedEffect[] {
  const { sleepRating } = params;
  const earned = earnedOn(params.gameDate, params.logs);
  const { strained } = strainingLogs(params.logs, params.gameDate, params.limits);
  return (Object.entries(EFFECTS) as [EffectCode, EffectDefinition][]).flatMap(([effect, { percent, earnedBy }]) => {
    if (typeof percent !== "number") {
      return sleepRating !== null && percent[sleepRating] > 0 ? [{ effect, percent: percent[sleepRating], strained: [] }] : [];
    }
    if (earnedBy === "STRAIN") return strained.length > 0 ? [{ effect, percent, strained }] : [];
    return earned.has(effect) ? [{ effect, percent, strained: [] }] : [];
  });
}

/**
 * The buffs a log started, from what was active for it and what is right after it was done. `again` is
 * one that was running and starts its hours over. A buff that already lasts the rest of the day
 * has nothing new to tell.
 */
export function startedBuffs(
  logId: string,
  before: readonly ActiveEffect[],
  after: readonly ActiveEffect[],
): (ActiveEffect & { again: boolean })[] {
  return after.flatMap((e) => {
    if (EFFECTS[e.effect].kind !== "BUFF" || e.earnedBy.at(-1) !== logId) return [];
    const again = before.some((b) => b.effect === e.effect);
    return again && e.endsAt === null ? [] : [{ ...e, again }];
  });
}

const listNames = (names: readonly string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** What an effect does, for the player: "+10% Education and Career mastery XP". */
export function effectSummary({ effect, percent, strained }: EarnedEffect): string {
  const { kind, scope }: EffectDefinition = EFFECTS[effect];
  const what =
    "everything" in scope
      ? "XP from everything"
      : `${listNames("skills" in scope ? scope.skills : scope.categories.map((c) => CATEGORY_LABELS[c]))} mastery XP`;
  const cut =
    strained.length > 0
      ? `, and ${OVERTRAINING.creditCutPercent}% fewer ${listNames(strained.map((a) => ATTRIBUTE_INFO[a].name))} points`
      : "";
  return `${kind === "BUFF" ? "+" : "-"}${percent}% ${what}${cut}`;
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
