// Every tunable number used by the game rules lives here (CLAUDE.md, rule 8).
// Each value names the doc it comes from.

/** docs/XP_TABLES.md, Character Levels. */
export const CHARACTER_LEVELS = {
  maxLevel: 30,
  level2Xp: 50,
  // From Level 3: base + coefficient × (level − 2)^exponent, rounded to the nearest roundTo.
  curveBase: 100,
  curveCoefficient: 17.81,
  curveExponent: 1.5,
  roundTo: 5,
} as const;

/** docs/XP_TABLES.md, Skill Levels. */
export const SKILL_LEVELS = {
  maxLevel: 50,
  // From Level 2: level2Xp × growth^(level − 2), rounded half up.
  level2Xp: 15,
  growth: 1.1,
} as const;

/** docs/LEVEL_UNLOCKS.md and docs/QUEST_SYSTEM.md, Quest Slots. */
export const SLOTS = {
  standardQuestBase: 1,
  standardQuestEveryLevels: 3,
  skillBase: 5,
  skillEveryLevels: 4,
  skillMax: 12,
} as const;

/** docs/DAYS_AND_TIME_ZONES.md, The Game Day. */
export const GAME_DAY = {
  /** Day change when no sleep schedule is set, in minutes after local midnight (4:00 AM). */
  defaultDayChangeMinutes: 4 * 60,
  /** A game day is never shorter than this. */
  minDayHours: 20,
} as const;

/** docs/ACTIVITY_CATALOG.md, Proposed Reward Values. */
export const LOGGING = {
  /**
   * Logs per activity per game day that give XP. Counted across all versions of the
   * activity (its activity_group), decided 2026-12-02.
   */
  rewardedLogsPerActivityPerDay: 2,
  /** Character XP from logs per game day. */
  dailyCharacterXpCap: 15,
  /** Recorded by the morning sleep check-in, never through the activity log. */
  notLoggableGroups: ["HLT_SLEEP"],
  /**
   * Quick picks on the log screen. Not set by the docs (ACTIVITY_CATALOG says "most
   * recent and most used"); 8 is a placeholder until decided.
   */
  quickPickCount: 8,
} as const;

/** docs/QUEST_SYSTEM.md, Choosing a Quest and Rewards; docs/XP_TABLES.md, Quest XP. */
export const STANDARD_QUESTS = {
  cardsPerOffer: 3,
  rerollsPerCard: 1,
  xpMin: 10,
  xpMax: 25,
  /** Sleep and naps are never dealt as quests (docs/ACTIVITY_CATALOG.md, Sleep). */
  neverQuestGroups: ["HLT_SLEEP", "HLT_NAP"],
  /** No activity of these skills is ever dealt as a quest (decided 2026-12-02). */
  neverQuestSkills: ["Sleep"],
  /** The Turn in amount is rounded up to this many decimals, so turning it in always completes. */
  turnInDecimals: 2,
  /**
   * New cards take their flavor line only from mentor lines with this status (R2.5).
   * PLACEHOLDER lines stay in the database for cards already dealt.
   */
  dealtMentorLineStatus: "FINAL",
} as const;

/**
 * docs/STREAK_SYSTEM.md, Ilyra's Grace. Marks needed for the next Grace, by Grace held:
 * the first takes `firstRequirement`, and each step adds `stepIncrease` more than the
 * step before (3, 6, 12, 21, 33, 48, 66, 87, 111…, decided 12/04/2026). No cap.
 */
export const ILYRAS_GRACE = {
  firstRequirement: 3,
  stepIncrease: 3,
} as const;

/**
 * docs/STREAK_SYSTEM.md, Streaks in the MVP: a game day with at least one log. The
 * messages are placeholders from docs/IMPLEMENTATION_SPEC.md (R2.4) until final text is
 * written; "{count}" is filled in on the server.
 */
export const MAIN_STREAK = {
  code: "MAIN",
  name: "Main streak",
  condition: "A game day with at least one logged activity.",
  period: "DAY",
  target: 1,
  activeMessage: "You've shown up {count} days running.",
  brokenMessage: "Your streak ended at {count} days. Today is a fresh start.",
} as const;

/** docs/ACHIEVEMENT_SYSTEM.md (Quest Completion) and docs/XP_TABLES.md (Achievement XP). */
export const CHALLENGE_ACCEPTED = {
  code: "CHALLENGE_ACCEPTED",
  title: "Challenge Accepted",
  description: "Complete your first quest.",
  xpReward: 50,
} as const;
