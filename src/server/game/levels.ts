// Character and skill levels from total XP (docs/XP_TABLES.md).

import { CHARACTER_LEVELS, SKILL_LEVELS } from "./config";

export type LevelProgress = {
  level: number;
  totalXp: number;
  /** XP earned since reaching the current level. */
  xpIntoLevel: number;
  /** XP the next level costs, or null at the cap. */
  xpForNextLevel: number | null;
  isMaxLevel: boolean;
};

/** XP needed to go from level − 1 to this level. */
export function characterXpForLevel(level: number): number {
  const c = CHARACTER_LEVELS;
  if (level <= 1) return 0;
  if (level === 2) return c.level2Xp;
  const raw = c.curveBase + c.curveCoefficient * Math.pow(level - 2, c.curveExponent);
  return Math.round(raw / c.roundTo) * c.roundTo;
}

/** XP needed to go from level − 1 to this level. Level 1 is free (the first log). */
export function skillXpForLevel(level: number): number {
  if (level <= 1) return 0;
  // Math.round rounds half up for positive numbers.
  return Math.round(SKILL_LEVELS.level2Xp * Math.pow(SKILL_LEVELS.growth, level - 2));
}

/** Total XP at which each level is reached, indexed by level (index 0 unused). */
function thresholds(maxLevel: number, xpForLevel: (level: number) => number): number[] {
  const totals = [0, 0];
  for (let level = 2; level <= maxLevel; level++) {
    totals[level] = totals[level - 1] + xpForLevel(level);
  }
  return totals;
}

const CHARACTER_TOTALS = thresholds(CHARACTER_LEVELS.maxLevel, characterXpForLevel);
const SKILL_TOTALS = thresholds(SKILL_LEVELS.maxLevel, skillXpForLevel);

export function characterTotalXpForLevel(level: number): number {
  return CHARACTER_TOTALS[Math.min(Math.max(level, 1), CHARACTER_LEVELS.maxLevel)];
}

export function skillTotalXpForLevel(level: number): number {
  return SKILL_TOTALS[Math.min(Math.max(level, 1), SKILL_LEVELS.maxLevel)];
}

function progress(totalXp: number, totals: number[], maxLevel: number): LevelProgress {
  const xp = Math.max(0, totalXp);
  let level = 1;
  while (level < maxLevel && xp >= totals[level + 1]) level++;
  const isMaxLevel = level === maxLevel;
  return {
    level,
    totalXp: xp,
    xpIntoLevel: xp - totals[level],
    xpForNextLevel: isMaxLevel ? null : totals[level + 1] - totals[level],
    isMaxLevel,
  };
}

/** Character level 1 to 30. XP past the cap is kept but gives no more levels. */
export function characterProgress(totalXp: number): LevelProgress {
  return progress(totalXp, CHARACTER_TOTALS, CHARACTER_LEVELS.maxLevel);
}

/**
 * Skill level 0 to 50. A skill is Level 0 until its first log while in a skill slot
 * (`unlocked`), which takes it to Level 1; that log's skill XP counts toward Level 2.
 */
export function skillProgress(totalXp: number, unlocked: boolean): LevelProgress {
  if (!unlocked) {
    return { level: 0, totalXp: 0, xpIntoLevel: 0, xpForNextLevel: null, isMaxLevel: false };
  }
  return progress(totalXp, SKILL_TOTALS, SKILL_LEVELS.maxLevel);
}

/** Levels gained (positive) or lost (negative) when total XP changes. */
export function characterLevelChange(totalXpBefore: number, totalXpAfter: number) {
  const from = characterProgress(totalXpBefore).level;
  const to = characterProgress(totalXpAfter).level;
  return { from, to, change: to - from };
}
