// Shapes the API returns. Browser-safe: pages render these and never work out game values.

import type { Category } from "./categories";

export type ApiError = { error: { code: string; message: string } };

/** Moments the UI can show after an action (docs/IMPLEMENTATION_SPEC.md, API Routes). */
export type GameEvent =
  | { type: "XP_GAINED"; amount: number }
  | { type: "LEVEL_UP"; from: number; to: number }
  | { type: "NEW_SKILL"; skillId: string; skillName: string }
  | { type: "SKILL_LEVEL_UP"; skillId: string; skillName: string; from: number; to: number }
  | { type: "QUEST_COMPLETED"; questId: string; xpReward: number }
  | { type: "ACHIEVEMENT_UNLOCKED"; code: string; title: string; xpReward: number }
  | { type: "NEW_OFFER"; slotIndex: number; offerId: string };

export type SkillOption = {
  id: string;
  name: string;
  category: Category;
  specialization: string;
};

export type SkillsByCategory = Record<Category, SkillOption[]>;

export type ActivityOption = {
  code: string;
  activityGroup: string;
  name: string;
  aliases: string[];
  intensity: "LIGHT" | "MODERATE" | "HEAVY";
  category: Category;
  specialization: string;
  skillId: string;
  skillName: string;
  unit: string;
};

export type LevelView = {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  /** Null at the level cap. */
  xpForNextLevel: number | null;
  isMaxLevel: boolean;
};

export type SkillSlotView = {
  slotIndex: number;
  skillId: string;
  name: string;
  category: Category;
  /** False until the skill's first log takes it to Level 1. */
  unlocked: boolean;
  progress: LevelView;
};

export type QuestCardView = {
  position: number;
  activityCode: string;
  activityName: string;
  skillName: string;
  category: Category;
  unit: string;
  targetAmount: number;
  xpReward: number;
  rerollsLeft: number;
  mentor: { speaker: string; line: string };
};

export type QuestOfferView = { id: string; cards: QuestCardView[] };

export type ActiveQuestView = {
  id: string;
  activityName: string;
  unit: string;
  targetAmount: number;
  progress: number;
  xpReward: number;
  mentor: { speaker: string; line: string };
};

export type QuestSlotView = {
  slotIndex: number;
  quest: ActiveQuestView | null;
  offer: QuestOfferView | null;
};

export type CharacterSheet = {
  name: string;
  character: LevelView;
  /** "YYYY-MM-DD", the player's current game date. */
  gameDate: string;
  day: { timeZone: string; bedtime: string; wakeTime: string };
  /** `empty` lists the unlocked slots with no skill yet, which the player is prompted to fill. */
  skillSlots: { unlocked: number; slots: SkillSlotView[]; empty: number[] };
  questSlots: QuestSlotView[];
  achievements: { code: string; title: string; unlockedAt: string }[];
};

export type CharacterResponse = { character: CharacterSheet; events: GameEvent[] };
