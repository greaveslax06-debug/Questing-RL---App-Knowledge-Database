// Slot counts from character level (docs/LEVEL_UNLOCKS.md).

import { SLOTS } from "./config";

/** 1 at Level 1, one more every 3 levels (11 at Level 30). */
export function standardQuestSlots(level: number): number {
  return SLOTS.standardQuestBase + Math.floor(level / SLOTS.standardQuestEveryLevels);
}

/** 5 at Level 1, one more every 4 levels, at most 12. */
export function skillSlots(level: number): number {
  return Math.min(SLOTS.skillMax, SLOTS.skillBase + Math.floor(level / SLOTS.skillEveryLevels));
}

export type SlotUnlocks = { questSlots: number; skillSlots: number };

/** Slots gained going from one level to a higher one (shown on the level-up moment). */
export function slotsUnlocked(fromLevel: number, toLevel: number): SlotUnlocks {
  return {
    questSlots: Math.max(0, standardQuestSlots(toLevel) - standardQuestSlots(fromLevel)),
    skillSlots: Math.max(0, skillSlots(toLevel) - skillSlots(fromLevel)),
  };
}

/**
 * The next level that adds a quest or skill slot, or null past the last one. The
 * character sheet shows it so there's always something to look forward to
 * (docs/LEVEL_UNLOCKS.md, Unlock Rules). The slice only builds slot unlocks.
 */
export function nextSlotUnlock(level: number, maxLevel: number): ({ level: number } & SlotUnlocks) | null {
  for (let next = level + 1; next <= maxLevel; next++) {
    const unlocks = slotsUnlocked(next - 1, next);
    if (unlocks.questSlots > 0 || unlocks.skillSlots > 0) return { level: next, ...unlocks };
  }
  return null;
}
