// Character creation and the character sheet's numbers (docs/CHARACTER_CREATION.md,
// docs/XP_TABLES.md, docs/LEVEL_UNLOCKS.md).

import { CATEGORIES, type Category } from "@/lib/categories";
import { characterProgress, type LevelProgress } from "./levels";
import { skillSlots, standardQuestSlots } from "./slots";

export type StarterSkillChoice = Record<Category, string>;

export type StarterSlot = { slotIndex: number; skillId: string; category: Category };

export type StarterSkillsResult =
  | { ok: true; slots: StarterSlot[] }
  | { ok: false; reason: "UNKNOWN_SKILL" | "WRONG_CATEGORY"; category: Category };

/**
 * Checks the five starter skills, one per life category, against the skill catalog
 * and puts them in slots 0 to 4 in category order (Fitness first, Hobbies last).
 */
export function starterSkillSlots(
  choice: StarterSkillChoice,
  catalog: readonly { id: string; category: string }[],
): StarterSkillsResult {
  const byId = new Map(catalog.map((s) => [s.id, s]));
  const slots: StarterSlot[] = [];
  for (const [slotIndex, category] of CATEGORIES.entries()) {
    const skill = byId.get(choice[category]);
    if (!skill) return { ok: false, reason: "UNKNOWN_SKILL", category };
    if (skill.category !== category) return { ok: false, reason: "WRONG_CATEGORY", category };
    slots.push({ slotIndex, skillId: skill.id, category });
  }
  return { ok: true, slots };
}

export type CharacterSummary = {
  progress: LevelProgress;
  /** How many Standard quest slots the character has. */
  standardQuestSlots: number;
  /** How many skill slots the character has unlocked. */
  skillSlots: number;
};

/** Level, progress to the next level and slot counts, all from total XP. */
export function characterSummary(totalXp: number): CharacterSummary {
  const progress = characterProgress(totalXp);
  return {
    progress,
    standardQuestSlots: standardQuestSlots(progress.level),
    skillSlots: skillSlots(progress.level),
  };
}
