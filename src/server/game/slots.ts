// Slot counts and unlocks from character level (docs/LEVEL_UNLOCKS.md).

import { EFFECT_RULES, SLOTS, STANDARD_QUESTS } from "./config";

/** 1 at Level 1, one more every 3 levels (11 at Level 30). */
export function standardQuestSlots(level: number): number {
  return SLOTS.standardQuestBase + Math.floor(level / SLOTS.standardQuestEveryLevels);
}

/** 5 at Level 1, one more every 4 levels, at most 12. */
export function skillSlots(level: number): number {
  return Math.min(SLOTS.skillMax, SLOTS.skillBase + Math.floor(level / SLOTS.skillEveryLevels));
}

/** Whether a character can modify quest cards and create quests from an attribute or a skill. */
export function canModifyQuests(level: number): boolean {
  return level >= STANDARD_QUESTS.modifyFromLevel;
}

/** Whether a character can earn buffs and debuffs. */
export function hasStatusEffects(level: number): boolean {
  return level >= EFFECT_RULES.fromLevel;
}

export type LevelUnlocks = {
  questSlots: number;
  skillSlots: number;
  /** Modifying cards, and creating quests from an attribute or a skill. */
  modifyQuests: boolean;
  /** Buffs and debuffs. */
  statusEffects: boolean;
};

/** What going from one level to a higher one unlocks (shown on the level-up moment). */
export function levelUnlocks(fromLevel: number, toLevel: number): LevelUnlocks {
  return {
    modifyQuests: !canModifyQuests(fromLevel) && canModifyQuests(toLevel),
    statusEffects: !hasStatusEffects(fromLevel) && hasStatusEffects(toLevel),
    questSlots: Math.max(0, standardQuestSlots(toLevel) - standardQuestSlots(fromLevel)),
    skillSlots: Math.max(0, skillSlots(toLevel) - skillSlots(fromLevel)),
  };
}

/**
 * The next level that unlocks something, or null past the last one. The character sheet
 * shows it so there's always something to look forward to (docs/LEVEL_UNLOCKS.md, Unlock
 * Rules). It names only the unlocks that are built.
 */
export function nextLevelUnlock(level: number, maxLevel: number): ({ level: number } & LevelUnlocks) | null {
  for (let next = level + 1; next <= maxLevel; next++) {
    const unlocks = levelUnlocks(next - 1, next);
    if (unlocks.modifyQuests || unlocks.statusEffects || unlocks.questSlots > 0 || unlocks.skillSlots > 0) return { level: next, ...unlocks };
  }
  return null;
}
