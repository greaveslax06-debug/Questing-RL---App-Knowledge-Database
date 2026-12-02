// Every tunable number used by the game rules lives here (CLAUDE.md, rule 8).
// Each value names the doc it comes from. More are added in Milestone 2.

/** docs/ACHIEVEMENT_SYSTEM.md (Quest Completion) and docs/XP_TABLES.md (Achievement XP). */
export const CHALLENGE_ACCEPTED = {
  code: "CHALLENGE_ACCEPTED",
  title: "Challenge Accepted",
  description: "Complete your first quest.",
  xpReward: 50,
} as const;
