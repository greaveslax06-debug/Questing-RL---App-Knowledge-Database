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
