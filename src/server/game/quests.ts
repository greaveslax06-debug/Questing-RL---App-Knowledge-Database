// Standard quest offers, quest progress and completion rewards (docs/QUEST_SYSTEM.md).

import { CHALLENGE_ACCEPTED, STANDARD_QUESTS } from "./config";

/** Returns a number in [0, 1). Pass Math.random in production, a seeded one in tests. */
export type Rng = () => number;

export type Intensity = "LIGHT" | "MODERATE" | "HEAVY";
export type ActivityUnit = "MINUTES" | "HOURS" | "SESSIONS" | "COUNT" | "REPS" | "PAGES" | "LITERS";

export type QuestActivity = {
  code: string;
  activityGroup: string;
  intensity: Intensity;
  category: string;
  skillId: string;
  skillName: string;
  unit: ActivityUnit;
  defaultAmount: number;
  intensityScore: number;
  questKinds: string[];
  versionsDifferBy: "AMOUNT" | "KIND";
  active: boolean;
};

export type MentorLineRef = { id: string; category: string };

export type DealtCard = {
  activityCode: string;
  activityGroup: string;
  targetAmount: number;
  xpReward: number;
  mentorLineId: string;
};

const INTENSITY_RANK: Record<Intensity, number> = { LIGHT: 0, MODERATE: 1, HEAVY: 2 };
const TIME_UNITS: ReadonlySet<ActivityUnit> = new Set(["MINUTES", "HOURS"]);

// ---------------------------------------------------------------------------
// Offers
// ---------------------------------------------------------------------------

/** Base XP for a Standard quest, rolled when the card is dealt: 10 to 25. */
export function rollQuestXp(rng: Rng): number {
  const { xpMin, xpMax } = STANDARD_QUESTS;
  return xpMin + Math.floor(rng() * (xpMax - xpMin + 1));
}

function pickOne<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)];
}

/**
 * Activities a Standard quest card can be dealt for: active Light versions whose
 * quest_types include STANDARD, for skills in the player's skill slots. Sleep and naps,
 * and every activity of the Sleep skill, are never quests.
 */
export function eligibleStandardActivities(
  catalog: readonly QuestActivity[],
  slottedSkillIds: ReadonlySet<string>,
): QuestActivity[] {
  const never = STANDARD_QUESTS.neverQuestGroups as readonly string[];
  const neverSkills = STANDARD_QUESTS.neverQuestSkills as readonly string[];
  return catalog.filter(
    (a) =>
      a.active &&
      a.intensity === "LIGHT" &&
      a.questKinds.includes("STANDARD") &&
      slottedSkillIds.has(a.skillId) &&
      !never.includes(a.activityGroup) &&
      !neverSkills.includes(a.skillName),
  );
}

function dealCard(activity: QuestActivity, mentorLines: readonly MentorLineRef[], rng: Rng): DealtCard {
  const lines = mentorLines.filter((l) => l.category === activity.category);
  if (lines.length === 0) {
    throw new Error(`No mentor lines for category ${activity.category}`);
  }
  return {
    activityCode: activity.code,
    activityGroup: activity.activityGroup,
    targetAmount: activity.defaultAmount,
    xpReward: rollQuestXp(rng),
    mentorLineId: pickOne(lines, rng).id,
  };
}

/**
 * Deals an offer for an empty slot: up to 3 cards, each a different activity, none for
 * an activity in `excludedGroups` (active quests and other open offers). Fewer cards
 * come back only when fewer activities are eligible.
 */
export function dealOffer(params: {
  eligible: readonly QuestActivity[];
  excludedGroups: ReadonlySet<string>;
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
}): DealtCard[] {
  const pool = params.eligible.filter((a) => !params.excludedGroups.has(a.activityGroup));
  const cards: DealtCard[] = [];
  while (cards.length < STANDARD_QUESTS.cardsPerOffer && pool.length > 0) {
    const index = Math.floor(params.rng() * pool.length);
    const [activity] = pool.splice(index, 1);
    // A group can have several eligible rows only if the catalog marks more than one
    // Light row; never deal the same activity twice.
    for (let i = pool.length - 1; i >= 0; i--) {
      if (pool[i].activityGroup === activity.activityGroup) pool.splice(i, 1);
    }
    cards.push(dealCard(activity, params.mentorLines, params.rng));
  }
  return cards;
}

export type RerollResult =
  | { ok: true; card: DealtCard; rerollsLeft: number }
  | { ok: false; reason: "NO_REROLLS_LEFT" | "NO_ELIGIBLE_ACTIVITY" };

/**
 * Replaces one card. The new card can't repeat the activity it replaces, any card on
 * show in this offer, or anything in `excludedGroups`; its XP is rolled again.
 */
export function rerollCard(params: {
  rerollsLeft: number;
  /** Activity groups of every card currently on show in this offer, including the one replaced. */
  shownGroups: ReadonlySet<string>;
  excludedGroups: ReadonlySet<string>;
  eligible: readonly QuestActivity[];
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
}): RerollResult {
  if (params.rerollsLeft <= 0) return { ok: false, reason: "NO_REROLLS_LEFT" };
  const pool = params.eligible.filter(
    (a) => !params.shownGroups.has(a.activityGroup) && !params.excludedGroups.has(a.activityGroup),
  );
  if (pool.length === 0) return { ok: false, reason: "NO_ELIGIBLE_ACTIVITY" };
  return {
    ok: true,
    card: dealCard(pickOne(pool, params.rng), params.mentorLines, params.rng),
    rerollsLeft: params.rerollsLeft - 1,
  };
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

/**
 * Whether a log of `log` counts toward an objective on `objective`:
 * - Same activity, versions differ by AMOUNT: any version.
 * - Same activity, versions differ by KIND: the same version or a heavier one.
 * - Another activity: only for MINUTES or HOURS objectives, with the same skill, the
 *   same unit and an intensity_score at least as high.
 */
export function logCountsToward(objective: QuestActivity, log: QuestActivity): boolean {
  if (log.activityGroup === objective.activityGroup) {
    if (objective.versionsDifferBy === "AMOUNT") return true;
    return INTENSITY_RANK[log.intensity] >= INTENSITY_RANK[objective.intensity];
  }
  return (
    TIME_UNITS.has(objective.unit) &&
    log.unit === objective.unit &&
    log.skillId === objective.skillId &&
    log.intensityScore >= objective.intensityScore
  );
}

export type ProgressLog = {
  id: string;
  loggedAt: Date;
  amount: number;
  activity: QuestActivity;
};

export type ObjectiveProgress = {
  /** How much of each log counted. Logs that added nothing are left out. */
  contributions: { logId: string; amountCounted: number }[];
  progress: number;
  complete: boolean;
};

/**
 * Adds up the qualifying logs made after the pick, oldest first, and drops anything
 * beyond the target. Pass the non-deleted logs; recalculating after a correction gives
 * the new progress.
 */
export function objectiveProgress(params: {
  objective: QuestActivity;
  targetAmount: number;
  pickedAt: Date;
  logs: readonly ProgressLog[];
}): ObjectiveProgress {
  const qualifying = params.logs
    .filter((l) => l.loggedAt > params.pickedAt && logCountsToward(params.objective, l.activity))
    .sort((a, b) => a.loggedAt.getTime() - b.loggedAt.getTime());

  const contributions: ObjectiveProgress["contributions"] = [];
  let progress = 0;
  for (const log of qualifying) {
    const room = params.targetAmount - progress;
    if (room <= 0) break;
    const amountCounted = Math.min(log.amount, room);
    contributions.push({ logId: log.id, amountCounted });
    progress += amountCounted;
  }
  return { contributions, progress, complete: progress >= params.targetAmount };
}

// ---------------------------------------------------------------------------
// Completion
// ---------------------------------------------------------------------------

/**
 * Character XP for completing a quest. The first completion also unlocks Challenge
 * Accepted (+50). The caller adds `totalXp` in one go, before checking for a level-up.
 */
export function completionRewards(params: { questXp: number; isFirstCompletion: boolean }) {
  const achievementXp = params.isFirstCompletion ? CHALLENGE_ACCEPTED.xpReward : 0;
  return {
    questXp: params.questXp,
    achievementXp,
    unlocksChallengeAccepted: params.isFirstCompletion,
    totalXp: params.questXp + achievementXp,
  };
}
