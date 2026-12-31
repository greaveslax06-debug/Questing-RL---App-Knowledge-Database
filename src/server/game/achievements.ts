// Achievements (docs/ACHIEVEMENT_SYSTEM.md). Pure rules: no database, no clock.
//
// The service gathers a character's facts (level, main streak, completed quests, best
// mastery per category); these rules say which achievements those facts earn, how far
// along each one is, and how the Achievements tab orders them. Unlocking, XP and moments
// are the service's job (R3.3).
//
// Decided 2026-12-07 (R3.2), for the backfill when R3 goes live and for every later check:
// - Streak achievements are earned by the personal best, so a streak that already
//   reached the target counts even if it has since ended. Their bars follow the
//   current streak.
// - Comeback Story needs a streak of at least 1 day to have ended first; a missed day
//   with no streak running ends nothing.
// - Mastery achievements use the highest mastery of any skill in the category, even one that
//   has left its slot. A skill that has never been slotted doesn't count (updated 2026-12-22).

import {
  ACHIEVEMENT_DISPLAY,
  type AchievementCategory,
  type AchievementDefinition,
  type AchievementKind,
} from "./config";
import { characterProgress } from "./levels";
import type { DayResult } from "./streaks";

export type ComebackStreak = {
  /** The count of the current streak, if it started after an earlier streak ended. */
  count: number;
  /** The longest count reached by any streak that started after one ended. */
  best: number;
};

export type AchievementFacts = {
  /** The character level (the higher of the level reached and the level the XP gives). */
  level: number;
  /** The main streak: its current count and personal best. */
  streak: { count: number; best: number };
  /** From `comebackStreak`; null while no streak has ended yet. */
  comeback: ComebackStreak | null;
  /** Quests completed, of any type. */
  questsCompleted: number;
  /**
   * How many of those the player had modified before picking. The rest count as taken as dealt:
   * unchanged skill cards, and every quest from before cards could be modified (Q5).
   */
  modifiedQuestsCompleted: number;
  /** Categories with at least one completed quest. */
  categoriesWithQuest: ReadonlySet<AchievementCategory>;
  /** The highest mastery of any skill in each category that has been in a slot (missing means none started). */
  bestMastery: Partial<Record<AchievementCategory, number>>;
};

/**
 * Walks the main streak's judged days, oldest first (the StreakPeriod results), to find
 * the streaks built after one ended, for Comeback Story. Returns null while no streak
 * of at least 1 day has ended. Grace days pause a streak, as in `judgePeriod`.
 */
export function comebackStreak(results: Iterable<DayResult>): ComebackStreak | null {
  let count = 0;
  let ended = false;
  let best = 0;
  for (const result of results) {
    if (result === "MARKED") {
      count += 1;
      if (ended) best = Math.max(best, count);
    } else if (result === "MISSED") {
      if (count > 0) ended = true;
      count = 0;
    }
  }
  return ended ? { count, best } : null;
}

/** Which bar color an achievement uses on the tab: one per kind of progress. */
export type ProgressKind = "level" | "streak" | "quests" | "mastery";

const PROGRESS_KIND: Record<AchievementKind, ProgressKind> = {
  CHARACTER_LEVEL: "level",
  STREAK: "streak",
  STREAK_COMEBACK: "streak",
  QUESTS_COMPLETED: "quests",
  BOTH_QUEST_PATHS: "quests",
  CATEGORY_FIRST_QUEST: "quests",
  CATEGORY_MASTERY: "mastery",
};

export type AchievementProgress = {
  code: string;
  progressKind: ProgressKind;
  /** Progress in the achievement's own terms (level, days, quests or mastery), at most `target`. */
  current: number;
  target: number;
  /** Whether the facts earn it. */
  qualifies: boolean;
  /** Whether it has progress to show on the tab (before it's earned). */
  started: boolean;
};

function measure(a: AchievementDefinition, facts: AchievementFacts): { current: number; reached: number; started: boolean } {
  const category = a.category;
  switch (a.kind) {
    case "CHARACTER_LEVEL":
      return { current: facts.level, reached: facts.level, started: facts.level >= ACHIEVEMENT_DISPLAY.levelShownFrom };
    case "STREAK":
      // The bar follows the current streak; the personal best earns it.
      return { current: facts.streak.count, reached: facts.streak.best, started: facts.streak.best > 0 };
    case "STREAK_COMEBACK":
      return {
        current: facts.comeback?.count ?? 0,
        reached: facts.comeback?.best ?? 0,
        started: facts.comeback !== null,
      };
    case "QUESTS_COMPLETED":
      return { current: facts.questsCompleted, reached: facts.questsCompleted, started: facts.questsCompleted > 0 };
    case "BOTH_QUEST_PATHS": {
      const modified = Math.min(1, facts.modifiedQuestsCompleted);
      const asDealt = Math.min(1, facts.questsCompleted - facts.modifiedQuestsCompleted);
      return { current: modified + asDealt, reached: modified + asDealt, started: facts.questsCompleted > 0 };
    }
    case "CATEGORY_FIRST_QUEST": {
      const done = category !== null && facts.categoriesWithQuest.has(category) ? 1 : 0;
      return { current: done, reached: done, started: done > 0 };
    }
    case "CATEGORY_MASTERY": {
      const mastery = category === null ? 0 : (facts.bestMastery[category] ?? 0);
      return { current: mastery, reached: mastery, started: mastery > 0 };
    }
  }
}

export function achievementProgress(a: AchievementDefinition, facts: AchievementFacts): AchievementProgress {
  const { current, reached, started } = measure(a, facts);
  return {
    code: a.code,
    progressKind: PROGRESS_KIND[a.kind],
    current: Math.min(current, a.target),
    target: a.target,
    qualifies: reached >= a.target,
    started,
  };
}

/**
 * The achievements the facts earn that aren't unlocked yet, in catalog order. A character
 * holds each one at most once (TC-ACH-005): codes in `unlocked` never come back.
 */
export function newlyEarned(
  catalog: readonly AchievementDefinition[],
  facts: AchievementFacts,
  unlocked: ReadonlySet<string>,
): AchievementDefinition[] {
  return catalog
    .filter((a) => !unlocked.has(a.code) && achievementProgress(a, facts).qualifies)
    .sort((x, y) => x.sortOrder - y.sortOrder);
}

/**
 * The unlocked achievements an edit or delete of a log made untrue, in catalog order: true for
 * the facts before it and not after (docs/ACHIEVEMENT_SYSTEM.md, How Achievements Work). Level
 * achievements never revert, because the level never drops.
 */
export function madeUntrue(
  catalog: readonly AchievementDefinition[],
  before: Omit<AchievementFacts, "level">,
  after: Omit<AchievementFacts, "level">,
  unlocked: ReadonlySet<string>,
): AchievementDefinition[] {
  const qualifies = (a: AchievementDefinition, facts: Omit<AchievementFacts, "level">) =>
    achievementProgress(a, { ...facts, level: 0 }).qualifies;
  return catalog
    .filter((a) => a.kind !== "CHARACTER_LEVEL" && unlocked.has(a.code) && qualifies(a, before) && !qualifies(a, after))
    .sort((x, y) => x.sortOrder - y.sortOrder);
}

/** XP for a set of achievements earned together (added before the level-up check). */
export function achievementXp(earned: readonly AchievementDefinition[]): number {
  return earned.reduce((sum, a) => sum + a.xpReward, 0);
}

/**
 * Everything one event earns, with its XP added before the level-up check
 * (docs/XP_TABLES.md): first the achievements that don't depend on the level, whose XP
 * joins the event's other XP; then the level achievements, for the level that total
 * reaches. Level achievements give no XP, so they can't move the level further.
 *
 * `characterXp` is the character's XP after the event's other XP (logs, quests);
 * `levelReached` is the highest level stored before the event.
 */
export function settleAchievements(params: {
  catalog: readonly AchievementDefinition[];
  facts: Omit<AchievementFacts, "level">;
  unlocked: ReadonlySet<string>;
  characterXp: number;
  levelReached: number;
}): { earned: AchievementDefinition[]; xp: number; characterXpAfter: number; level: number } {
  const { catalog, facts, unlocked } = params;
  const isLevel = (a: AchievementDefinition) => a.kind === "CHARACTER_LEVEL";

  // The level doesn't matter here: these kinds never read it.
  const first = newlyEarned(catalog.filter((a) => !isLevel(a)), { ...facts, level: 0 }, unlocked);
  const xp = achievementXp(first);
  const characterXpAfter = params.characterXp + xp;
  const level = characterProgress(characterXpAfter, params.levelReached).level;
  const levelOnes = newlyEarned(catalog.filter(isLevel), { ...facts, level }, unlocked);
  return { earned: [...first, ...levelOnes], xp, characterXpAfter, level };
}

export type BoardEntry = AchievementProgress & {
  category: AchievementDefinition["category"];
  title: string;
  description: string;
  xpReward: number;
};

export type EarnedEntry = {
  code: string;
  title: string;
  description: string;
  xpReward: number;
  unlockedAt: Date;
};

/**
 * The Achievements tab (docs/ACHIEVEMENT_SYSTEM.md, Display): achievements with progress
 * started, closest to finished first, and the earned ones apart, newest first. A hidden
 * achievement shows only once earned. Ties keep the catalog's order.
 */
export function achievementBoard(
  catalog: readonly AchievementDefinition[],
  facts: AchievementFacts,
  unlocks: readonly { code: string; unlockedAt: Date }[],
): { inProgress: BoardEntry[]; earned: EarnedEntry[] } {
  const unlockedAt = new Map(unlocks.map((u) => [u.code, u.unlockedAt]));
  const order = new Map(catalog.map((a) => [a.code, a.sortOrder]));

  const inProgress = catalog
    .filter((a) => !unlockedAt.has(a.code) && !a.hidden)
    .map((a): BoardEntry => ({
      ...achievementProgress(a, facts),
      category: a.category,
      title: a.title,
      description: a.description,
      xpReward: a.xpReward,
    }))
    .filter((p) => p.started)
    .sort((x, y) => y.current / y.target - x.current / x.target || order.get(x.code)! - order.get(y.code)!);

  const earned = catalog
    .filter((a) => unlockedAt.has(a.code))
    .map((a): EarnedEntry => ({
      code: a.code,
      title: a.title,
      description: a.description,
      xpReward: a.xpReward,
      unlockedAt: unlockedAt.get(a.code)!,
    }))
    .sort((x, y) => y.unlockedAt.getTime() - x.unlockedAt.getTime() || order.get(x.code)! - order.get(y.code)!);

  return { inProgress, earned };
}
