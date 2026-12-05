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
  /** XP a correction took back that the current level needed (character only; skills are always 0). */
  xpOwed: number;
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
    xpOwed: 0,
  };
}

/**
 * Character level 1 to 30. XP past the cap is kept but gives no more levels.
 *
 * The level never goes down (docs/CHARACTER_AND_MASTERY.md): it's the higher of
 * `levelReached` (the highest level the character has reached) and the level the XP
 * gives. When a correction leaves total XP below what that level needs, the difference
 * is XP owed; new XP repays it before the bar moves toward the next level.
 */
export function characterProgress(totalXp: number, levelReached: number = 1): LevelProgress {
  const earned = progress(totalXp, CHARACTER_TOTALS, CHARACTER_LEVELS.maxLevel);
  const level = Math.min(Math.max(levelReached, earned.level), CHARACTER_LEVELS.maxLevel);
  if (level === earned.level) return earned;
  const isMaxLevel = level === CHARACTER_LEVELS.maxLevel;
  return {
    level,
    totalXp: earned.totalXp,
    xpIntoLevel: 0,
    xpForNextLevel: isMaxLevel ? null : CHARACTER_TOTALS[level + 1] - CHARACTER_TOTALS[level],
    isMaxLevel,
    xpOwed: CHARACTER_TOTALS[level] - earned.totalXp,
  };
}

/**
 * Skill level 0 to 50. A skill is Level 0 until its first log while in a skill slot
 * (`unlocked`), which takes it to Level 1; that log's skill XP counts toward Level 2.
 * Unlike the character level, a skill's level can go down after a correction.
 */
export function skillProgress(totalXp: number, unlocked: boolean): LevelProgress {
  if (!unlocked) {
    return { level: 0, totalXp: 0, xpIntoLevel: 0, xpForNextLevel: null, isMaxLevel: false, xpOwed: 0 };
  }
  return progress(totalXp, SKILL_TOTALS, SKILL_LEVELS.maxLevel);
}

/** Levels gained when total XP changes. The level never goes down, so `change` is never negative. */
export function characterLevelChange(totalXpBefore: number, totalXpAfter: number, levelReached: number = 1) {
  const from = characterProgress(totalXpBefore, levelReached).level;
  const to = characterProgress(totalXpAfter, from).level;
  return { from, to, change: to - from };
}
