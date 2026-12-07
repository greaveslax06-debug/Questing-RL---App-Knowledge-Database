// Shapes the API returns. Browser-safe: pages render these and never work out game values.

import type { Category } from "./categories";

export type ApiError = { error: { code: string; message: string; details?: unknown } };

/** Moments the UI can show after an action (docs/IMPLEMENTATION_SPEC.md, API Routes). */
export type GameEvent =
  | { type: "XP_GAINED"; amount: number }
  | { type: "LEVEL_UP"; from: number; to: number; unlocks: { questSlots: number; skillSlots: number } }
  | { type: "NEW_SKILL"; skillId: string; skillName: string }
  | { type: "SKILL_LEVEL_UP"; skillId: string; skillName: string; from: number; to: number }
  | { type: "QUEST_COMPLETED"; questId: string; activityName: string; xpReward: number }
  | { type: "ACHIEVEMENT_UNLOCKED"; code: string; title: string; description: string; xpReward: number }
  /**
   * Everything a character already qualified for as R3 went live, given at once (R3.3).
   * Shown as one moment. `xpTotal` is the XP they add up to.
   */
  | {
      type: "ACHIEVEMENTS_BACKFILLED";
      achievements: { code: string; title: string; xpReward: number }[];
      xpTotal: number;
    }
  | { type: "NEW_OFFER"; slotIndex: number; offerId: string }
  /** The first log of a game day: today will count toward the streak once it's judged. */
  | { type: "STREAK_DAY_MARKED" }
  /** Days judged at a day change. `graceHeld` and `count` are after the judging. */
  | { type: "STREAK_GRACE_EARNED"; earned: number; graceHeld: number; count: number; message: string }
  | { type: "STREAK_GRACE_USED"; used: number; graceHeld: number; count: number; message: string }
  | { type: "STREAK_BROKEN"; endedAt: number; message: string };

/** Which bar color an achievement uses: one per kind of progress (R3.4). */
export type AchievementProgressKind = "level" | "streak" | "quests" | "mastery";

/**
 * The Achievements tab (docs/ACHIEVEMENT_SYSTEM.md, Display). `inProgress` holds the
 * achievements with progress started, closest to finished first, measured in their own
 * terms (Level 7 of 10, 13 of 25 mastery). `earned` is newest first.
 */
export type AchievementsView = {
  inProgress: {
    code: string;
    title: string;
    description: string;
    xpReward: number;
    progressKind: AchievementProgressKind;
    current: number;
    target: number;
  }[];
  earned: { code: string; title: string; description: string; xpReward: number; unlockedAt: string }[];
};

/** The main streak on the character sheet (R2.4). The count goes up when a day is judged. */
export type StreakView = {
  count: number;
  best: number;
  graceHeld: number;
  graceProgress: number;
  /** Marks needed for the next Grace ("7 of 12"). */
  graceNeeded: number;
  /** Whether today has a log yet, so it will count once judged. */
  todayMarked: boolean;
  /** The streak's active message with the count filled in, or null with no streak running. */
  message: string | null;
};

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
  defaultAmount: number;
  maxAmountPerLog: number;
  /** False for a night's sleep, which isn't logged through the activity log. */
  loggable: boolean;
};

export type ActivitiesResponse = { activities: ActivityOption[]; quickPicks: string[] };

export type LogView = {
  id: string;
  activityCode: string;
  activityGroup: string;
  activityName: string;
  intensity: "LIGHT" | "MODERATE" | "HEAVY";
  skillName: string;
  unit: string;
  amount: number;
  loggedAt: string;
  rewarded: boolean;
  characterXp: number;
  /** 0 when the skill wasn't in a slot, or the log was past the daily limit. */
  skillXp: number;
  skillSlotted: boolean;
  /** Null when the log can be edited or deleted. */
  correctionBlock: "LOCKED" | "NOT_TODAY" | null;
  /** Every change to the amount, oldest first. newAmount null means deleted. */
  history: { oldAmount: number; newAmount: number | null; changedAt: string }[];
};

export type TodayLogs = { gameDate: string; logs: LogView[] };

/** POST /api/logs, PATCH and DELETE /api/logs/[id]. */
export type LogActionResponse = {
  character: CharacterSheet;
  today: TodayLogs;
  events: GameEvent[];
  /** The log that was made or changed (null after a delete). */
  log: LogView | null;
};

/**
 * Sent with a 409 MASTERY_LOSS_WARNING: the skill mastery the correction would take away
 * (`to` 0 means back to not started). The character level never drops, so it isn't here.
 */
export type MasteryLossDetails = {
  skills: { skillId: string; skillName: string; from: number; to: number }[];
};

export type LevelView = {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  /** Null at the level cap. */
  xpForNextLevel: number | null;
  isMaxLevel: boolean;
  /** Character XP a correction took back that the level needed; repaid before the bar moves. Always 0 for skills. */
  xpOwed: number;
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
  activityCode: string;
  activityName: string;
  skillName: string;
  /** ISO time of the pick. Only logs made after it count. */
  pickedAt: string;
  unit: string;
  targetAmount: number;
  progress: number;
  /** What the Turn in button fills in: the amount still needed, worked out on the server. */
  remaining: number;
  xpReward: number;
  mentor: { speaker: string; line: string };
};

export type CompletedQuestView = {
  id: string;
  activityName: string;
  unit: string;
  targetAmount: number;
  xpReward: number;
  completedAt: string;
};

export type QuestSlotView = {
  slotIndex: number;
  quest: ActiveQuestView | null;
  offer: QuestOfferView | null;
};

export type DayView = {
  /** The settings in effect now. */
  timeZone: string;
  bedtime: string;
  wakeTime: string;
  /** A change waiting for the day change at `effectiveAt` (ISO); it can be replaced or cancelled. */
  pending: { timeZone: string; bedtime: string; wakeTime: string; effectiveAt: string } | null;
  /** Set on the game day a change took effect: no new change until this day change (ISO). */
  changeLockedUntil: string | null;
};

/** What saving or cancelling day settings did. */
export type SettingsOutcome = "SCHEDULED" | "REPLACED" | "CANCELLED" | "NOTHING_CHANGED";

/** PATCH and DELETE /api/character/settings. */
export type SettingsResponse = { character: CharacterSheet; events: GameEvent[]; outcome: SettingsOutcome };

export type NewDayChoiceView = { gameDate: string; quests: ActiveQuestView[] };

export type CharacterSheet = {
  name: string;
  character: LevelView;
  /** "YYYY-MM-DD", the player's current game date. */
  gameDate: string;
  day: DayView;
  /** `empty` lists the unlocked slots with no skill yet, which the player is prompted to fill. */
  skillSlots: { unlocked: number; slots: SkillSlotView[]; empty: number[] };
  questSlots: QuestSlotView[];
  /** The next level that opens a quest or skill slot, or null past the last one. */
  nextUnlock: { level: number; questSlots: number; skillSlots: number } | null;
  /** The most recent completed quests, newest first. */
  completedQuests: CompletedQuestView[];
  /** Keep or swap for unfinished quests, at the first visit of a new game day. Null when none waits. */
  newDayChoice: NewDayChoiceView | null;
  achievements: AchievementsView;
  streak: StreakView;
};

export type CharacterResponse = { character: CharacterSheet; events: GameEvent[] };

export type QuestsResponse = { questSlots: QuestSlotView[]; completedQuests: CompletedQuestView[] };
