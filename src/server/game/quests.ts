// Standard quest offers, quest progress and completion rewards (docs/QUEST_SYSTEM.md).

import { poolOf, questMultiplier, reducedXp, type DayPools } from "./attributes";
import { STANDARD_QUESTS, type Attribute, type LoadPool } from "./config";
import type { GameDate } from "./gameDay";

/** Returns a number in [0, 1). Pass Math.random in production, a seeded one in tests. */
export type Rng = () => number;

export type Intensity = "LIGHT" | "MODERATE" | "HEAVY";
export type ActivityUnit = "MINUTES" | "HOURS" | "SESSIONS" | "COUNT" | "REPS" | "PAGES" | "CUPS";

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
  /** The attribute it builds, which sets its load pool. */
  attribute: Attribute;
  questKinds: string[];
  versionsDifferBy: "AMOUNT" | "KIND";
  active: boolean;
};

export type MentorLineRef = { id: string; category: string; status: string };

export type DealtCard = {
  activityCode: string;
  activityGroup: string;
  targetAmount: number;
  xpReward: number;
  mentorLineId: string;
};

/** Light to Heavy. */
export const INTENSITY_RANK: Record<Intensity, number> = { LIGHT: 0, MODERATE: 1, HEAVY: 2 };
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
 * quest_types include STANDARD. Sleep and naps are never quests.
 */
function isStandardQuestActivity(a: QuestActivity): boolean {
  const never = STANDARD_QUESTS.neverQuestGroups as readonly string[];
  return (
    a.active &&
    a.intensity === "LIGHT" &&
    a.questKinds.includes("STANDARD") &&
    !never.includes(a.activityGroup)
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
 *
 * The room check comes first (docs/QUEST_SYSTEM.md, Diminishing Returns): an activity whose
 * load pool is full today is left out of every step.
 */
export function standardQuestCandidates(
  catalog: readonly QuestActivity[],
  slottedSkillIds: ReadonlySet<string>,
  /** Categories of the slotted skills. Pass them when the catalog may leave a slotted skill out. */
  slottedCategories: ReadonlySet<string> = new Set(
    catalog.filter((a) => slottedSkillIds.has(a.skillId)).map((a) => a.category),
  ),
  fullPools: ReadonlySet<LoadPool> = new Set(),
): { eligible: QuestActivity[]; fallbacks: QuestActivity[][] } {
  const eligible: QuestActivity[] = [];
  const sameCategory: QuestActivity[] = [];
  const rest: QuestActivity[] = [];
  for (const a of catalog) {
    if (!isStandardQuestActivity(a) || fullPools.has(poolOf(a.attribute))) continue;
    if (slottedSkillIds.has(a.skillId)) eligible.push(a);
    else if (slottedCategories.has(a.category)) sameCategory.push(a);
    else rest.push(a);
  }
  return { eligible, fallbacks: [sameCategory, rest] };
}

/**
 * Each card gets one of its category's FINAL mentor lines (R2.5). Retired PLACEHOLDER
 * lines are never dealt again; cards already dealt keep pointing at theirs.
 */
function dealCard(activity: QuestActivity, mentorLines: readonly MentorLineRef[], rng: Rng): DealtCard {
  const lines = mentorLines.filter(
    (l) => l.category === activity.category && l.status === STANDARD_QUESTS.dealtMentorLineStatus,
  );
  if (lines.length === 0) {
    throw new Error(`No ${STANDARD_QUESTS.dealtMentorLineStatus} mentor lines for category ${activity.category}`);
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
 * Fewer cards, or none, come back only when nothing is left anywhere: with the Physical and
 * Mental pools both full, the Recovery activities can run out (decided 12/13/2026).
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

/** What dealing one new card in place of another needs. */
type ReplacementParams = {
  /** Activity groups of every card currently on show in this offer, including the one replaced. */
  shownGroups: ReadonlySet<string>;
  excludedGroups: ReadonlySet<string>;
  eligible: readonly QuestActivity[];
  fallbacks?: readonly (readonly QuestActivity[])[];
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
};

/**
 * Deals one new card in place of another, or null when there's nothing new to deal. It can't
 * repeat the activity it replaces, any card on show in this offer, or anything in
 * `excludedGroups`; its XP is rolled again. It comes from `eligible` first, then `fallbacks`,
 * like a dealt card. On its own it replaces a card whose activity was retired, at no cost.
 */
export function dealReplacement(params: ReplacementParams): DealtCard | null {
  const blocked = new Set([...params.shownGroups, ...params.excludedGroups]);
  const activity = drawFromTiers([params.eligible, ...(params.fallbacks ?? [])], blocked, params.rng);
  return activity && dealCard(activity, params.mentorLines, params.rng);
}

export type RerollResult =
  | { ok: true; card: DealtCard; rerollsLeft: number }
  | { ok: false; reason: "NO_REROLLS_LEFT" | "NO_ELIGIBLE_ACTIVITY" };

/** Replaces one card at the player's request, using up a reroll (see dealReplacement). */
export function rerollCard(params: ReplacementParams & { rerollsLeft: number }): RerollResult {
  if (params.rerollsLeft <= 0) return { ok: false, reason: "NO_REROLLS_LEFT" };
  const card = dealReplacement(params);
  if (!card) return { ok: false, reason: "NO_ELIGIBLE_ACTIVITY" };
  return { ok: true, card, rerollsLeft: params.rerollsLeft - 1 };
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
  /** The day it counts for. In the late-night window that can be the day that just ended. */
  gameDate: GameDate;
  /** Added later through Missed Day Entry: never counts toward a quest. */
  missedDayEntry: boolean;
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
 * beyond the target. A late-night log for the day that just ended doesn't count toward a
 * quest picked after midnight (DAYS_AND_TIME_ZONES, The Game Day), and a missed-day entry
 * never counts (LOGOUT_RITUAL, Missed Day Entry). Pass the non-deleted logs; recalculating
 * after a correction gives the new progress.
 */
export function objectiveProgress(params: {
  objective: QuestActivity;
  targetAmount: number;
  pickedAt: Date;
  /** The game date of the pick. */
  pickedOn: GameDate;
  logs: readonly ProgressLog[];
}): ObjectiveProgress {
  const qualifying = params.logs
    .filter(
      (l) =>
        !l.missedDayEntry &&
        l.loggedAt > params.pickedAt &&
        l.gameDate >= params.pickedOn &&
        logCountsToward(params.objective, l.activity),
    )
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
// Slots
// ---------------------------------------------------------------------------

/**
 * Quest slots to show: the level's slot count, or more if a correction lowered the
 * level while a higher slot held a quest or offer. Slots are never taken away
 * (docs/QUEST_SYSTEM.md, Quest Slots).
 */
export function visibleQuestSlots(levelSlots: number, occupied: Iterable<number>): number {
  let count = levelSlots;
  for (const index of occupied) count = Math.max(count, index + 1);
  return count;
}

/** Slots with no active quest and no open offer, which need an offer dealt. */
export function emptyQuestSlots(slotCount: number, occupied: Iterable<number>): number[] {
  const taken = new Set(occupied);
  const empty: number[] = [];
  for (let index = 0; index < slotCount; index++) if (!taken.has(index)) empty.push(index);
  return empty;
}

export type EndedQuest = { status: "COMPLETED" | "SWAPPED"; endedAt: Date; activityGroups: readonly string[] };

/**
 * Activity groups a slot's next offer skips: the activities of the slot's most recently
 * ended quest, if it was completed, so the cards feel fresh (QUEST_SYSTEM, decided
 * 12/03/2026). A swapped quest's activity may come back. Rerolls on that offer skip
 * them too; once the offer's card is picked, the slot's latest quest is active again.
 */
export function justCompletedGroups(endedInSlot: readonly EndedQuest[]): string[] {
  let latest: EndedQuest | null = null;
  for (const quest of endedInSlot) {
    if (!latest || quest.endedAt.getTime() > latest.endedAt.getTime()) latest = quest;
  }
  return latest?.status === "COMPLETED" ? [...latest.activityGroups] : [];
}

// ---------------------------------------------------------------------------
// Settling active quests after a log action
// ---------------------------------------------------------------------------

export type ActiveQuestInput = {
  id: string;
  slotIndex: number;
  pickedAt: Date;
  pickedOn: GameDate;
  xpReward: number;
  /** Standard quests have exactly one objective. */
  objective: { id: string; activity: QuestActivity; targetAmount: number };
};

export type QuestSettlement = {
  /** New progress for every active quest's objective (replaces what was stored). */
  progress: {
    questId: string;
    objectiveId: string;
    contributions: ObjectiveProgress["contributions"];
    progress: number;
  }[];
  /** Quests whose target is now reached, by slot. Their logs get locked. */
  completed: {
    questId: string;
    slotIndex: number;
    /** The card's XP after diminishing returns. Set now, whatever later corrections do. */
    xpPaid: number;
    /** The pool whose load lowered it, or null when it paid in full. */
    reducedPool: LoadPool | null;
    lockedLogIds: string[];
  }[];
  /**
   * Quest XP. Achievements the completions earn (Challenge Accepted and the rest) come from
   * game/achievements.ts and are added with it before the level-up check.
   */
  totalXp: number;
};

/**
 * Recalculates every active quest from the character's logs (pass the non-deleted ones)
 * and works out which quests complete and what they pay. One log can count toward
 * several quests. `day` is the game date whose logs changed: a quest that completes is paid
 * by how full its pool is that day, leaving out its own logs.
 */
export function settleQuests(params: {
  quests: readonly ActiveQuestInput[];
  logs: readonly ProgressLog[];
  day: DayPools;
}): QuestSettlement {
  const progress: QuestSettlement["progress"] = [];
  const completed: QuestSettlement["completed"] = [];

  for (const quest of [...params.quests].sort((a, b) => a.slotIndex - b.slotIndex)) {
    const result = objectiveProgress({
      objective: quest.objective.activity,
      targetAmount: quest.objective.targetAmount,
      pickedAt: quest.pickedAt,
      pickedOn: quest.pickedOn,
      logs: params.logs,
    });
    progress.push({
      questId: quest.id,
      objectiveId: quest.objective.id,
      contributions: result.contributions,
      progress: result.progress,
    });
    if (result.complete) {
      const lockedLogIds = result.contributions.map((c) => c.logId);
      const { attribute } = quest.objective.activity;
      const multiplier = questMultiplier({
        attribute,
        dayLogs: params.day.logs,
        questLogIds: new Set(lockedLogIds),
        optimal: params.day.optimal,
      });
      const xpPaid = reducedXp(quest.xpReward, multiplier);
      completed.push({
        questId: quest.id,
        slotIndex: quest.slotIndex,
        xpPaid,
        reducedPool: xpPaid < quest.xpReward ? poolOf(attribute) : null,
        lockedLogIds,
      });
    }
  }

  return { progress, completed, totalXp: completed.reduce((sum, q) => sum + q.xpPaid, 0) };
}

/** Finds the card at `position` among an offer's cards on show. */
export function cardAtPosition<T extends { position: number; active: boolean }>(
  cards: readonly T[],
  position: number,
): T | null {
  return cards.find((c) => c.active && c.position === position) ?? null;
}

/**
 * The amount a quest still needs, for the Turn in button (R2.2). Rounded up to
 * `turnInDecimals`, so logging it always reaches the target even after uneven sums
 * (0.3 + 0.3 hours of 1 hour leaves 0.4, not 0.39999).
 */
export function amountStillNeeded(targetAmount: number, counted: number): number {
  const scale = 10 ** STANDARD_QUESTS.turnInDecimals;
  const left = targetAmount - counted;
  if (left <= 0) return 0;
  // The small nudge keeps exact values (0.4 stored as 0.4000000001) from rounding up a step.
  return Math.ceil(left * scale - 1e-6) / scale;
}
