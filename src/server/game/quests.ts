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
 * Whether an activity can ever be a Standard quest card: an active Light version whose
 * quest_types include STANDARD. Sleep and naps, and every activity of the Sleep skill,
 * are never quests.
 */
function isStandardQuestActivity(a: QuestActivity): boolean {
  const never = STANDARD_QUESTS.neverQuestGroups as readonly string[];
  const neverSkills = STANDARD_QUESTS.neverQuestSkills as readonly string[];
  return (
    a.active &&
    a.intensity === "LIGHT" &&
    a.questKinds.includes("STANDARD") &&
    !never.includes(a.activityGroup) &&
    !neverSkills.includes(a.skillName)
  );
}

/** Standard quest activities for skills in the player's skill slots. */
export function eligibleStandardActivities(
  catalog: readonly QuestActivity[],
  slottedSkillIds: ReadonlySet<string>,
): QuestActivity[] {
  return catalog.filter((a) => isStandardQuestActivity(a) && slottedSkillIds.has(a.skillId));
}

/**
 * Where cards come from, in order of preference (decided 2026-12-02): the player's
 * slotted skills first; if they can't fill the offer, other skills in the same
 * categories as the slotted skills; then the rest of the catalog.
 */
export function standardQuestCandidates(
  catalog: readonly QuestActivity[],
  slottedSkillIds: ReadonlySet<string>,
  /** Categories of the slotted skills. Pass them when the catalog may leave a slotted skill out. */
  slottedCategories: ReadonlySet<string> = new Set(
    catalog.filter((a) => slottedSkillIds.has(a.skillId)).map((a) => a.category),
  ),
): { eligible: QuestActivity[]; fallbacks: QuestActivity[][] } {
  const eligible: QuestActivity[] = [];
  const sameCategory: QuestActivity[] = [];
  const rest: QuestActivity[] = [];
  for (const a of catalog) {
    if (!isStandardQuestActivity(a)) continue;
    if (slottedSkillIds.has(a.skillId)) eligible.push(a);
    else if (slottedCategories.has(a.category)) sameCategory.push(a);
    else rest.push(a);
  }
  return { eligible, fallbacks: [sameCategory, rest] };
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

/** Draws from the first tier that still has an activity whose group isn't blocked. */
function drawFromTiers(
  tiers: readonly (readonly QuestActivity[])[],
  blockedGroups: ReadonlySet<string>,
  rng: Rng,
): QuestActivity | null {
  for (const tier of tiers) {
    const pool = tier.filter((a) => !blockedGroups.has(a.activityGroup));
    if (pool.length > 0) return pickOne(pool, rng);
  }
  return null;
}

/**
 * Deals an offer for an empty slot: up to 3 cards, each a different activity, none for
 * an activity in `excludedGroups` (active quests and other open offers). Each card comes
 * from `eligible` while it has anything left, then from each of `fallbacks` in turn.
 * Fewer cards come back only when nothing is left anywhere.
 */
export function dealOffer(params: {
  eligible: readonly QuestActivity[];
  fallbacks?: readonly (readonly QuestActivity[])[];
  excludedGroups: ReadonlySet<string>;
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
}): DealtCard[] {
  const tiers = [params.eligible, ...(params.fallbacks ?? [])];
  const blocked = new Set(params.excludedGroups);
  const cards: DealtCard[] = [];
  while (cards.length < STANDARD_QUESTS.cardsPerOffer) {
    const activity = drawFromTiers(tiers, blocked, params.rng);
    if (!activity) break;
    blocked.add(activity.activityGroup); // Never the same activity twice in one offer.
    cards.push(dealCard(activity, params.mentorLines, params.rng));
  }
  return cards;
}

export type RerollResult =
  | { ok: true; card: DealtCard; rerollsLeft: number }
  | { ok: false; reason: "NO_REROLLS_LEFT" | "NO_ELIGIBLE_ACTIVITY" };

/**
 * Replaces one card. The new card can't repeat the activity it replaces, any card on
 * show in this offer, or anything in `excludedGroups`; its XP is rolled again. It comes
 * from `eligible` first, then `fallbacks`, like a dealt card.
 */
export function rerollCard(params: {
  rerollsLeft: number;
  /** Activity groups of every card currently on show in this offer, including the one replaced. */
  shownGroups: ReadonlySet<string>;
  excludedGroups: ReadonlySet<string>;
  eligible: readonly QuestActivity[];
  fallbacks?: readonly (readonly QuestActivity[])[];
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
}): RerollResult {
  if (params.rerollsLeft <= 0) return { ok: false, reason: "NO_REROLLS_LEFT" };
  const blocked = new Set([...params.shownGroups, ...params.excludedGroups]);
  const activity = drawFromTiers([params.eligible, ...(params.fallbacks ?? [])], blocked, params.rng);
  if (!activity) return { ok: false, reason: "NO_ELIGIBLE_ACTIVITY" };
  return {
    ok: true,
    card: dealCard(activity, params.mentorLines, params.rng),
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
