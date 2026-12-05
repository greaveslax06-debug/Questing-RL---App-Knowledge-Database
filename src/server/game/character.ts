// Character creation and the character sheet's numbers (docs/CHARACTER_CREATION.md,
// docs/XP_TABLES.md, docs/LEVEL_UNLOCKS.md).

import { characterProgress, type LevelProgress } from "./levels";
import { skillSlots, standardQuestSlots } from "./slots";

export type StarterSlot = { slotIndex: number; skillId: string };

export type StarterSkillsResult =
  | { ok: true; slots: StarterSlot[] }
  | { ok: false; reason: "NO_SKILLS" | "TOO_MANY" | "DUPLICATE" | "UNKNOWN_SKILL" };

/**
 * Checks the starter skills: 1 up to the Level 1 skill slot count, from any categories,
 * each once (decided 2026-12-02). They fill slots 0, 1, 2... in the order chosen; any
 * starter slots left over stay empty until the player fills them.
 */
export function starterSkillSlots(
  skillIds: readonly string[],
  catalog: readonly { id: string }[],
): StarterSkillsResult {
  if (skillIds.length === 0) return { ok: false, reason: "NO_SKILLS" };
  if (skillIds.length > skillSlots(1)) return { ok: false, reason: "TOO_MANY" };
  if (new Set(skillIds).size !== skillIds.length) return { ok: false, reason: "DUPLICATE" };
  const known = new Set(catalog.map((s) => s.id));
  if (!skillIds.every((id) => known.has(id))) return { ok: false, reason: "UNKNOWN_SKILL" };
  return { ok: true, slots: skillIds.map((skillId, slotIndex) => ({ slotIndex, skillId })) };
}

export type FillSlotResult =
  | { ok: true; slotIndex: number }
  | { ok: false; reason: "SLOT_LOCKED" | "SLOT_FILLED" | "ALREADY_SLOTTED" };

/**
 * Puts a skill in an empty skill slot. The slot must be unlocked at the character's
 * level and empty, and the skill can't already be in another slot.
 */
export function fillSkillSlot(params: {
  level: number;
  slotIndex: number;
  skillId: string;
  filled: readonly { slotIndex: number; skillId: string }[];
}): FillSlotResult {
  if (params.slotIndex < 0 || params.slotIndex >= skillSlots(params.level)) {
    return { ok: false, reason: "SLOT_LOCKED" };
  }
  if (params.filled.some((s) => s.slotIndex === params.slotIndex)) return { ok: false, reason: "SLOT_FILLED" };
  if (params.filled.some((s) => s.skillId === params.skillId)) return { ok: false, reason: "ALREADY_SLOTTED" };
  return { ok: true, slotIndex: params.slotIndex };
}

export type CharacterSummary = {
  progress: LevelProgress;
  /** How many Standard quest slots the character has. */
  standardQuestSlots: number;
  /** How many skill slots the character has unlocked. */
  skillSlots: number;
};

/**
 * Level, progress to the next level and slot counts, from total XP and the highest level
 * reached. Slots come from the level, which never goes down, so they're never taken away.
 */
export function characterSummary(totalXp: number, levelReached: number = 1): CharacterSummary {
  const progress = characterProgress(totalXp, levelReached);
  return {
    progress,
    standardQuestSlots: standardQuestSlots(progress.level),
    skillSlots: skillSlots(progress.level),
  };
}
