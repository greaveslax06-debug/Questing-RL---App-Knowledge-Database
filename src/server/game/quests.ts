// Standard quest cards, quest progress and completion rewards (docs/QUEST_SYSTEM.md). What's
// different about Elite quests is in elite.ts, and upgrades are in upgrades.ts.

import { poolOf, questMultiplier, reducedXp, type DayPools } from "./attributes";
import {
  RARITY_RULES,
  SEALED_CARDS,
  STANDARD_QUESTS,
  type Attribute,
  type BuiltAttribute,
  type LoadPool,
  type QuestRarity,
} from "./config";
import { daysBetween, type GameDate } from "./gameDay";
import { canModifyQuests, cardsPerOffer } from "./slots";
import type { ExerciseLimitation } from "@/lib/intake";
import type { PickBlock } from "@/lib/quests";

/** Returns a number in [0, 1). Pass Math.random in production, a seeded one in tests. */
export type Rng = () => number;

export type Intensity = "LIGHT" | "MODERATE" | "HEAVY";
export type ActivityUnit = "MINUTES" | "HOURS" | "SESSIONS" | "COUNT" | "REPS" | "PAGES" | "CUPS";

export type QuestActivity = {
  code: string;
  activityGroup: string;
  intensity: Intensity;
  category: string;
  /** A group of related skills within the category, such as Sports. */
  specialization: string;
  skillId: string;
  skillName: string;
  unit: ActivityUnit;
  defaultAmount: number;
  /** The most one log can hold, and the highest target a card can be raised to. */
  maxAmountPerLog: number;
  intensityScore: number;
  /** The attribute it builds, which sets its load pool. */
  attribute: Attribute;
  questKinds: string[];
  versionsDifferBy: "AMOUNT" | "KIND";
  /** CHOSEN waits until the player has chosen the activity once (chosenGroups). */
  randomPool: "EVERYONE" | "CHOSEN";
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

/** The lowest and highest base XP a card can roll. */
export type XpRange = { xpMin: number; xpMax: number };

/** Base XP for a quest, rolled when the card is dealt: 10 to 25 for a Standard quest. */
export function rollQuestXp(rng: Rng, { xpMin, xpMax }: XpRange = STANDARD_QUESTS): number {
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
  return canChangeInto(a) && a.intensity === "LIGHT" && a.questKinds.includes("STANDARD");
}

/** Whether a card can be changed into an activity: any active one except sleep and naps. */
export function canChangeInto(a: Pick<QuestActivity, "active" | "activityGroup">): boolean {
  const never = STANDARD_QUESTS.neverQuestGroups as readonly string[];
  return a.active && !never.includes(a.activityGroup);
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
  const withRoom = catalog.filter((a) => isStandardQuestActivity(a) && !fullPools.has(poolOf(a.attribute)));
  return inDealOrder(withRoom, slottedSkillIds, slottedCategories);
}

/** Sorts what can be dealt into the usual order: slotted skills, the same categories, the rest. */
export function inDealOrder(
  activities: readonly QuestActivity[],
  slottedSkillIds: ReadonlySet<string>,
  slottedCategories: ReadonlySet<string>,
): { eligible: QuestActivity[]; fallbacks: QuestActivity[][] } {
  const eligible: QuestActivity[] = [];
  const sameCategory: QuestActivity[] = [];
  const rest: QuestActivity[] = [];
  for (const a of activities) {
    if (slottedSkillIds.has(a.skillId)) eligible.push(a);
    else if (slottedCategories.has(a.category)) sameCategory.push(a);
    else rest.push(a);
  }
  return { eligible, fallbacks: [sameCategory, rest] };
}

/** Where an offer's cards come from: the usual draw, or an attribute or skill the player tapped. */
export type CardSource =
  | { kind: "RANDOM" }
  | { kind: "ATTRIBUTE"; attribute: BuiltAttribute }
  | { kind: "SKILL"; skillId: string };

/** One version of an activity, on a card or in an active quest. */
export type VersionRef = Pick<QuestActivity, "code" | "activityGroup">;

/** What a card can be dealt from. Goes into dealOffer and rerollCard as it is. */
export type CardCandidates = {
  eligible: readonly QuestActivity[];
  fallbacks?: readonly (readonly QuestActivity[])[];
  /**
   * What's dealt when an attribute or a skill has fewer activities than cards. For Standard
   * quests, more versions of the same activities, lightest first and without the versions
   * already in use. For Elite quests, activities that show only on a Standard card.
   */
  otherVersions?: readonly (readonly QuestActivity[])[];
  excludedGroups: ReadonlySet<string>;
  /** Every card pays this instead of a rolled reward. */
  flatXp?: number;
  /** What rolled rewards range between. A Standard quest's range when it's left out. */
  xpRange?: XpRange;
};

/**
 * The activities each kind of card is dealt from (docs/QUEST_SYSTEM.md, Getting cards):
 * - Random: the usual order (standardQuestCandidates), without full load pools, without the
 *   slot's just completed activity and without activities that wait to be chosen.
 * - Attribute: activities that raise it. Only the ones that wait to be chosen are left out.
 * - Skill: activities that train it, all of them, for a flat reward.
 *
 * An activity in an active quest isn't dealt in any version. One on an open card isn't either,
 * except as another version when an attribute or a skill runs short (decided 12/24/2026).
 */
export function cardCandidates(
  source: CardSource,
  params: {
    /** Every version of every activity. */
    catalog: readonly QuestActivity[];
    slottedSkillIds: ReadonlySet<string>;
    /** Activities the player has chosen (chosenGroups). */
    chosen: ReadonlySet<string>;
    /** What the active quests ask for. */
    activeQuests: readonly VersionRef[];
    /**
     * Every open card in every slot, the offer being rerolled included. A changed card counts
     * with its original quest too, so Reset card always works.
     */
    openCards: readonly VersionRef[];
    /** The activity just completed in this slot (justCompletedGroups). */
    justCompleted: readonly string[];
    fullPools: ReadonlySet<LoadPool>;
  },
): CardCandidates {
  const { catalog, slottedSkillIds, chosen, activeQuests, openCards } = params;
  const groupsInUse = [...activeQuests, ...openCards].map((v) => v.activityGroup);
  const canDeal = (a: QuestActivity) => canBeDealt(a, chosen);

  if (source.kind === "RANDOM") {
    const slottedCategories = new Set(catalog.filter((a) => slottedSkillIds.has(a.skillId)).map((a) => a.category));
    return {
      ...standardQuestCandidates(catalog.filter(canDeal), slottedSkillIds, slottedCategories, params.fullPools),
      excludedGroups: new Set([...groupsInUse, ...params.justCompleted]),
    };
  }

  const eligible = catalog.filter(
    (a) =>
      isStandardQuestActivity(a) &&
      (source.kind === "SKILL" ? a.skillId === source.skillId : a.attribute === source.attribute && canDeal(a)),
  );
  // Only Light versions are marked STANDARD, so the others follow their activity's Light one.
  const groups = new Set(eligible.map((a) => a.activityGroup));
  for (const quest of activeQuests) groups.delete(quest.activityGroup);
  const codesOnCards = new Set(openCards.map((v) => v.code));
  const spare = catalog.filter((a) => a.active && groups.has(a.activityGroup) && !codesOnCards.has(a.code));
  return {
    eligible,
    otherVersions: (["LIGHT", "MODERATE", "HEAVY"] as const).map((i) => spare.filter((a) => a.intensity === i)),
    excludedGroups: new Set(groupsInUse),
    flatXp: source.kind === "SKILL" ? STANDARD_QUESTS.flatXp : undefined,
  };
}

/** Whether an activity can be dealt to this player at random, or still waits to be chosen. */
export function canBeDealt(a: Pick<QuestActivity, "randomPool" | "activityGroup">, chosen: ReadonlySet<string>): boolean {
  return a.randomPool === "EVERYONE" || chosen.has(a.activityGroup);
}

/** Whether a skill can offer "Create a quest for ...". One with no Standard quests, such as Camping, can't. */
export function skillHasQuests(catalog: readonly QuestActivity[], skillId: string): boolean {
  return catalog.some((a) => a.skillId === skillId && isStandardQuestActivity(a));
}

/**
 * Whether every activity an attribute or a skill deals is already in an active quest, so the
 * app says there's a quest for it. Tennis has one activity, so one Tennis quest is enough.
 */
export function allOnActiveQuests(eligible: readonly VersionRef[], activeQuests: readonly VersionRef[]): boolean {
  const active = new Set(activeQuests.map((v) => v.activityGroup));
  return eligible.length > 0 && eligible.every((a) => active.has(a.activityGroup));
}

/**
 * The activities marked CHOSEN that the player has chosen, so Random and attribute cards can
 * deal them: logged once, in a slotted skill, or changed into on a card that was then picked.
 * Once chosen, an activity stays chosen, so the caller keeps the result.
 */
export function chosenGroups(params: {
  catalog: readonly QuestActivity[];
  loggedGroups: Iterable<string>;
  slottedSkillIds: ReadonlySet<string>;
  /** Activities a picked card had been changed into. */
  changedIntoGroups: Iterable<string>;
}): Set<string> {
  const chosen = new Set([...params.loggedGroups, ...params.changedIntoGroups]);
  return new Set(
    params.catalog
      .filter((a) => a.randomPool === "CHOSEN" && (chosen.has(a.activityGroup) || params.slottedSkillIds.has(a.skillId)))
      .map((a) => a.activityGroup),
  );
}

/**
 * One of a category's FINAL mentor lines (R2.5). Retired PLACEHOLDER lines are never dealt
 * again; cards already dealt keep pointing at theirs.
 */
function drawMentorLine(category: string, mentorLines: readonly MentorLineRef[], rng: Rng): string {
  const lines = mentorLines.filter((l) => l.category === category && l.status === STANDARD_QUESTS.dealtMentorLineStatus);
  if (lines.length === 0) {
    throw new Error(`No ${STANDARD_QUESTS.dealtMentorLineStatus} mentor lines for category ${category}`);
  }
  return pickOne(lines, rng).id;
}

function dealCard(
  activity: QuestActivity,
  { mentorLines, rng, flatXp, xpRange }: { mentorLines: readonly MentorLineRef[]; rng: Rng; flatXp?: number; xpRange?: XpRange },
): DealtCard {
  return {
    activityCode: activity.code,
    activityGroup: activity.activityGroup,
    targetAmount: activity.defaultAmount,
    xpReward: flatXp ?? rollQuestXp(rng, xpRange),
    mentorLineId: drawMentorLine(activity.category, mentorLines, rng),
  };
}

/**
 * The mentor line a changed card shows, or null when it shows the line it was dealt with
 * (docs/QUEST_SYSTEM.md, Modifying a card). A card moved to another category gets one of that
 * category's lines, and keeps it while it stays there, so changing the target doesn't draw again.
 */
export function changedMentorLine(params: {
  dealtCategory: string;
  /** The category of the activity the card asks for now. */
  category: string;
  /** The line an earlier change gave the card. */
  current: Pick<MentorLineRef, "id" | "category"> | null;
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
}): string | null {
  const { dealtCategory, category, current } = params;
  if (category === dealtCategory) return null;
  if (current?.category === category) return current.id;
  return drawMentorLine(category, params.mentorLines, params.rng);
}

/**
 * Draws from the first tier that still has an activity whose group isn't blocked. When every
 * activity is used up, draws another version of one, lightest first, if there are any.
 */
function drawActivity(
  { eligible, fallbacks = [], otherVersions = [] }: Omit<CardCandidates, "excludedGroups">,
  blockedGroups: ReadonlySet<string>,
  blockedCodes: ReadonlySet<string>,
  rng: Rng,
): QuestActivity | null {
  const tiers = [
    ...[eligible, ...fallbacks].map((tier) => tier.filter((a) => !blockedGroups.has(a.activityGroup))),
    ...otherVersions.map((tier) => tier.filter((a) => !blockedCodes.has(a.code))),
  ];
  const tier = tiers.find((t) => t.length > 0);
  return tier ? pickOne(tier, rng) : null;
}

/**
 * Deals an offer for an empty slot: up to `count` cards, each a different activity, none for
 * an activity in `excludedGroups` (active quests and other open offers). Each card comes
 * from `eligible` while it has anything left, then from each of `fallbacks` in turn, then
 * from `otherVersions`, the only way one activity fills several cards.
 * Fewer cards, or none, come back only when nothing is left anywhere: with the Physical and
 * Mental pools both full, the Recovery activities can run out (decided 12/13/2026).
 */
export function dealOffer(
  params: CardCandidates & {
    mentorLines: readonly MentorLineRef[];
    rng: Rng;
    /** From cardsPerOffer. Without it, what a new character gets. */
    count?: number;
  },
): DealtCard[] {
  const count = params.count ?? cardsPerOffer(1);
  const blockedGroups = new Set(params.excludedGroups);
  const blockedCodes = new Set<string>();
  const cards: DealtCard[] = [];
  while (cards.length < count) {
    const activity = drawActivity(params, blockedGroups, blockedCodes, params.rng);
    if (!activity) break;
    blockedGroups.add(activity.activityGroup);
    blockedCodes.add(activity.code);
    cards.push(dealCard(activity, params));
  }
  return cards;
}

/**
 * The new cards an open slot gets when the player answers Yes to "Want fresh quests for
 * today?", with the position each one takes. Cards from an earlier day are replaced, and an
 * offer that was dealt short is filled up. Cards dealt today stay. Nothing in `shown` comes back
 * as a "fresh" card, so without enough new activities the last of the older cards stay too. Only
 * an offer from an attribute or a skill can get another version of an activity that was on show.
 */
export function dealFreshCards(
  params: CardCandidates & {
    today: GameDate;
    cards: readonly { position: number; dealtOn: GameDate }[];
    /** Every card on show in any slot before the answer, with a changed card's original quest too. */
    shown: readonly VersionRef[];
    mentorLines: readonly MentorLineRef[];
    rng: Rng;
    /** How many cards an offer has now, from cardsPerOffer. */
    offerSize?: number;
  },
): { position: number; card: DealtCard }[] {
  const { today, cards } = params;
  const older = cards.filter((c) => c.dealtOn < today).map((c) => c.position);
  if (older.length === 0) return [];
  const taken = new Set(cards.map((c) => c.position));
  const empty = Array.from({ length: params.offerSize ?? cardsPerOffer(1) }, (_, i) => i).filter((i) => !taken.has(i));
  const positions = [...older.sort((a, b) => a - b), ...empty];
  const shownCodes = new Set(params.shown.map((v) => v.code));
  const fresh = dealOffer({
    ...params,
    excludedGroups: new Set([...params.excludedGroups, ...params.shown.map((v) => v.activityGroup)]),
    otherVersions: params.otherVersions?.map((tier) => tier.filter((a) => !shownCodes.has(a.code))),
    count: positions.length,
  });
  return fresh.map((card, i) => ({ position: positions[i], card }));
}

/** What dealing one new card in place of another needs. */
type ReplacementParams = CardCandidates & {
  /** Activity groups of every card currently on show in this offer, including the one replaced. */
  shownGroups: ReadonlySet<string>;
  mentorLines: readonly MentorLineRef[];
  rng: Rng;
};

/**
 * Deals one new card in place of another, or null when there's nothing new to deal. It can't
 * repeat the activity it replaces, any card on show in this offer, or anything in
 * `excludedGroups`; its XP is rolled again. It comes from `eligible` first, then `fallbacks`,
 * like a dealt card. An offer from an attribute or a skill can also get another version of
 * an activity on show (`otherVersions`, which leaves out the ones in use). On its own it
 * replaces a card whose activity was retired, at no cost.
 */
export function dealReplacement(params: ReplacementParams): DealtCard | null {
  const blocked = new Set([...params.shownGroups, ...params.excludedGroups]);
  const activity = drawActivity(params, blocked, new Set(), params.rng);
  return activity && dealCard(activity, params);
}

export type RerollResult =
  | { ok: true; card: DealtCard; rerollsLeft: number }
  | { ok: false; reason: "NO_REROLLS_LEFT" | "NO_ELIGIBLE_ACTIVITY" };

/** Rerolls a slot has left today. The count starts over on a new game day, not with new cards. */
export function slotRerollsLeft(used: { gameDate: GameDate; count: number } | null, today: GameDate): number {
  const usedToday = used?.gameDate === today ? used.count : 0;
  return Math.max(0, STANDARD_QUESTS.rerollsPerSlotPerDay - usedToday);
}

/** Replaces one card at the player's request, using up a reroll (see dealReplacement). */
export function rerollCard(params: ReplacementParams & { rerollsLeft: number }): RerollResult {
  if (params.rerollsLeft <= 0) return { ok: false, reason: "NO_REROLLS_LEFT" };
  const card = dealReplacement(params);
  if (!card) return { ok: false, reason: "NO_ELIGIBLE_ACTIVITY" };
  return { ok: true, card, rerollsLeft: params.rerollsLeft - 1 };
}

// ---------------------------------------------------------------------------
// Modifying and picking cards
// ---------------------------------------------------------------------------

/** What a card asks for. */
export type CardQuest = { activityCode: string; targetAmount: number };

/** Whether a card differs from the quest it was dealt with, in activity, version or target. */
export function isModified(dealt: CardQuest, card: CardQuest): boolean {
  return card.activityCode !== dealt.activityCode || card.targetAmount !== dealt.targetAmount;
}

export type ChangeRefusal =
  | "LEVEL_TOO_LOW"
  /** Not in the catalog, retired, or sleep and naps. */
  | "ACTIVITY_NOT_ALLOWED"
  | "ACTIVITY_IN_USE"
  | "ALREADY_MODIFIED_TODAY"
  | "TARGET_TOO_LOW"
  /** Above the activity's maximum amount per log (decided 12/24/2026). */
  | "TARGET_TOO_HIGH";

export type ChangeResult =
  | { ok: true; quest: CardQuest; xpReward: number; modified: boolean }
  | { ok: false; reason: ChangeRefusal };

/**
 * Changes a card's activity, version or target (docs/QUEST_SYSTEM.md, Modifying a card). The
 * XP is always worked out here from the dealt card: any difference pays the flat reward, and a
 * card set back to exactly what was dealt gets its own XP back (EX-XP-012, EX-XP-017). Without
 * a target, the version's default fills in.
 */
export function changeCard(params: {
  dealt: CardQuest & { xpReward: number };
  change: { activityCode: string; targetAmount?: number };
  catalog: readonly QuestActivity[];
  level: number;
  /** What the active quests ask for. An activity can be in only one active quest at a time. */
  activeQuests: readonly VersionRef[];
  /** Every other open card, with its original quest too. */
  otherCards: readonly VersionRef[];
  /** Activities already picked as a modified quest today, dropped ones included. */
  modifiedToday: ReadonlySet<string>;
}): ChangeResult {
  const { dealt, change } = params;
  const refuse = (reason: ChangeRefusal): ChangeResult => ({ ok: false, reason });
  if (!canModifyQuests(params.level)) return refuse("LEVEL_TOO_LOW");

  const activity = params.catalog.find((a) => a.code === change.activityCode);
  const quest = activity && {
    activityCode: activity.code,
    targetAmount: change.targetAmount ?? activity.defaultAmount,
  };
  if (quest && !isModified(dealt, quest)) return { ok: true, quest, xpReward: dealt.xpReward, modified: false };
  if (!activity || !quest || !canChangeInto(activity)) return refuse("ACTIVITY_NOT_ALLOWED");
  const sameActivity = (v: VersionRef) => v.activityGroup === activity.activityGroup;
  if (params.activeQuests.some(sameActivity)) return refuse("ACTIVITY_IN_USE");
  // The version the card was dealt with is its own, even next to other versions of the activity.
  if (params.otherCards.some(sameActivity) && activity.code !== dealt.activityCode) return refuse("ACTIVITY_IN_USE");
  if (params.modifiedToday.has(activity.activityGroup)) return refuse("ALREADY_MODIFIED_TODAY");
  // Written this way round so NaN is refused too.
  if (!(quest.targetAmount >= activity.defaultAmount)) return refuse("TARGET_TOO_LOW");
  if (quest.targetAmount > activity.maxAmountPerLog) return refuse("TARGET_TOO_HIGH");
  return { ok: true, quest, xpReward: STANDARD_QUESTS.flatXp, modified: true };
}

/**
 * Whether a card is sealed: a Heavy version of a physical activity, for a player who said an
 * injury or health condition limits their exercise. It follows the card's current version.
 */
export function isSealed(
  activity: Pick<QuestActivity, "intensity" | "category" | "specialization" | "attribute">,
  exerciseLimitation: ExerciseLimitation | null,
): boolean {
  if (exerciseLimitation !== "YES" || activity.intensity !== SEALED_CARDS.intensity) return false;
  return (
    (SEALED_CARDS.categories as readonly string[]).includes(activity.category) ||
    (SEALED_CARDS.specializations as readonly string[]).includes(activity.specialization) ||
    (SEALED_CARDS.attributes as readonly string[]).includes(activity.attribute)
  );
}

/**
 * Why a card can't be picked, or null if it can. An activity can be in only one active quest
 * at a time, whatever the version (EX-XP-018), and be one modified quest per game day. It's
 * the pick that counts, even if the quest is dropped later (EX-XP-007).
 */
export function pickBlock(params: {
  activity: QuestActivity;
  modified: boolean;
  /** What the active quests ask for. */
  activeQuests: readonly VersionRef[];
  exerciseLimitation: ExerciseLimitation | null;
  modifiedToday: ReadonlySet<string>;
}): PickBlock | null {
  if (params.activeQuests.some((v) => v.activityGroup === params.activity.activityGroup)) return "ACTIVITY_IN_USE";
  if (isSealed(params.activity, params.exerciseLimitation)) return "SEALED";
  if (params.modified && params.modifiedToday.has(params.activity.activityGroup)) return "ALREADY_MODIFIED_TODAY";
  return null;
}

// ---------------------------------------------------------------------------
// The daily question and stale quests
// ---------------------------------------------------------------------------

/**
 * Whether opening the quest log asks "Want fresh quests for today?": once per game day, when
 * an open slot has a card from an earlier day (decided 12/24/2026).
 */
export function freshQuestsDue(params: {
  today: GameDate;
  /** The last game date the question was answered on, whatever the answer. */
  answeredOn: GameDate | null;
  /** The game date each open card was dealt on. */
  cardsDealtOn: readonly GameDate[];
}): boolean {
  const { today, answeredOn, cardsDealtOn } = params;
  return (answeredOn === null || answeredOn < today) && cardsDealtOn.some((date) => date < today);
}

/**
 * Whether a Standard quest asks "Still on your path?": 3 game days after its last progress,
 * its pick or its last keep, whichever is latest. Last moved on Monday, it asks on Thursday.
 * Rare and Epic quests get 7 days, because their targets are bigger. A date skipped by a time
 * zone change was never a game day, so it doesn't count.
 */
export function isQuestStale(params: {
  today: GameDate;
  pickedOn: GameDate;
  lastProgressOn: GameDate | null;
  lastKeptOn: GameDate | null;
  passedOver?: readonly GameDate[];
  rarity?: QuestRarity;
}): boolean {
  const { today, pickedOn, lastProgressOn, lastKeptOn, passedOver = [], rarity = "COMMON" } = params;
  const from = [pickedOn, lastProgressOn, lastKeptOn].reduce<GameDate>((a, b) => (b !== null && b > a ? b : a), pickedOn);
  const skipped = passedOver.filter((date) => date > from && date <= today).length;
  return daysBetween(from, today) - skipped >= RARITY_RULES[rarity].staleAfterDays;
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
  /** When the player finished the activity, whenever it was logged. */
  doneAt: Date;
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
 * The logs that can count toward a quest at all, in the order they were done: done after the
 * pick, for the day of the pick or later, and not a missed-day entry. A walk at 8:00 AM doesn't
 * count toward a quest picked at noon, even if it's logged in the evening (EX-XP-014).
 */
export function logsSincePick(
  logs: readonly ProgressLog[],
  { pickedAt, pickedOn }: { pickedAt: Date; pickedOn: GameDate },
): ProgressLog[] {
  return logs
    .filter((l) => !l.missedDayEntry && l.doneAt > pickedAt && l.gameDate >= pickedOn)
    .sort((a, b) => a.doneAt.getTime() - b.doneAt.getTime());
}

/**
 * Adds up the qualifying logs done after the pick, oldest first, and drops anything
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
  return addUpTo(params.targetAmount, qualifyingLogs(params));
}

function qualifyingLogs(params: Omit<Parameters<typeof objectiveProgress>[0], "targetAmount">): ProgressLog[] {
  return logsSincePick(params.logs, params).filter((l) => logCountsToward(params.objective, l.activity));
}

/** Adds up logs in the order given, dropping anything beyond the target. */
export function addUpTo(targetAmount: number, logs: readonly ProgressLog[]): ObjectiveProgress {
  const contributions: ObjectiveProgress["contributions"] = [];
  let progress = 0;
  for (const log of logs) {
    const room = targetAmount - progress;
    if (room <= 0) break;
    const amountCounted = Math.min(log.amount, room);
    contributions.push({ logId: log.id, amountCounted });
    progress += amountCounted;
  }
  return { contributions, progress, complete: progress >= targetAmount };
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

export type EndedQuest = { status: "COMPLETED" | "DROPPED" | "SWAPPED"; endedAt: Date; activityGroups: readonly string[] };

/**
 * Activity groups a slot's next offer skips: the activities of the slot's most recently
 * ended quest, if it was completed, so the cards feel fresh (QUEST_SYSTEM, decided
 * 12/03/2026). A dropped or swapped quest's activity may come back. Rerolls on that offer skip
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

/**
 * What a completed quest pays (docs/QUEST_SYSTEM.md, Rewards): base XP × rarity × diminishing
 * returns × buffs and debuffs, rounded once. An Elite quest always pays in full, however full
 * its load pool is.
 */
export function questXp(params: {
  type: "STANDARD" | "ELITE";
  /** What the card showed. */
  baseXp: number;
  rarity?: QuestRarity;
  /** From questMultiplier. Ignored for an Elite quest. */
  poolMultiplier: number;
  /** What the buffs and debuffs active when it completes multiply it by. */
  effect?: number;
}): number {
  const { xpMultiplier } = RARITY_RULES[params.rarity ?? "COMMON"];
  const pool = params.type === "ELITE" ? 1 : params.poolMultiplier;
  return reducedXp(params.baseXp, xpMultiplier * pool * (params.effect ?? 1));
}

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
    /** The latest game date a log moved it on, or null. Decides when it goes stale (isQuestStale). */
    lastProgressOn: GameDate | null;
  }[];
  /** Quests whose target is now reached, by slot. Their logs get locked. */
  completed: {
    questId: string;
    slotIndex: number;
    /** The card's XP after diminishing returns and buffs. */
    xpPaid: number;
    /** What each left of it. Diminishing returns are settled now; the buffs can still change. */
    poolMultiplier: number;
    effect: number;
    /** The log that reached the target, in the order things were done, and the day it counts for. */
    finishedBy: string;
    finishedOn: GameDate;
    /** The pool whose load lowered it, or null when it paid in full. */
    reducedPool: LoadPool | null;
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
 * several quests. A quest that completes is paid by the log that finished it: how full its pool
 * is on that log's day, leaving out the quest's own logs, and the buffs active when it was done.
 */
export function settleQuests(params: {
  quests: readonly ActiveQuestInput[];
  logs: readonly ProgressLog[];
  poolsOn: (gameDate: GameDate) => DayPools;
  /** What the buffs active when a log was done multiply quest XP by. */
  effectFor?: (logId: string) => number;
}): QuestSettlement {
  const progress: QuestSettlement["progress"] = [];
  const completed: QuestSettlement["completed"] = [];

  for (const quest of [...params.quests].sort((a, b) => a.slotIndex - b.slotIndex)) {
    const result = questProgress(quest, params.logs);
    progress.push(progressEntry(quest, result, params.logs));
    if (result.complete) {
      const { attribute } = quest.objective.activity;
      const finishedBy = finishingLog(result);
      const finishedOn = params.logs.find((l) => l.id === finishedBy)!.gameDate;
      const day = params.poolsOn(finishedOn);
      const effect = params.effectFor?.(finishedBy) ?? 1;
      const poolMultiplier = questMultiplier({
        attribute,
        dayLogs: day.logs,
        questLogIds: new Set(result.contributions.map((c) => c.logId)),
        optimal: day.optimal,
      });
      const pay = { type: "STANDARD", baseXp: quest.xpReward, poolMultiplier } as const;
      completed.push({
        questId: quest.id,
        slotIndex: quest.slotIndex,
        xpPaid: questXp({ ...pay, effect }),
        poolMultiplier,
        effect,
        finishedBy,
        finishedOn,
        reducedPool: questXp(pay) < quest.xpReward ? poolOf(attribute) : null,
      });
    }
  }

  return { progress, completed, totalXp: completed.reduce((sum, q) => sum + q.xpPaid, 0) };
}

function questProgress(quest: ActiveQuestInput, logs: readonly ProgressLog[]): ObjectiveProgress {
  const { activity, targetAmount } = quest.objective;
  return objectiveProgress({ objective: activity, targetAmount, pickedAt: quest.pickedAt, pickedOn: quest.pickedOn, logs });
}

/** The log that reached a completed objective's target: the last one that counted. */
function finishingLog({ contributions }: ObjectiveProgress): string {
  return contributions[contributions.length - 1].logId;
}

function progressEntry(
  quest: ActiveQuestInput,
  result: ObjectiveProgress,
  logs: readonly ProgressLog[],
): QuestSettlement["progress"][number] {
  const counted = new Set(result.contributions.map((c) => c.logId));
  return {
    questId: quest.id,
    objectiveId: quest.objective.id,
    contributions: result.contributions,
    progress: result.progress,
    lastProgressOn: logs
      .filter((l) => counted.has(l.id))
      .reduce<GameDate | null>((latest, l) => (latest === null || l.gameDate > latest ? l.gameDate : latest), null),
  };
}

/**
 * What becomes of a completed quest that an edit undid. It returns to its slot, active, unless a
 * new quest has been picked there (SLOT_TAKEN): then it's closed. A quest for the same activity
 * in another slot doesn't stop it, and a log then counts toward both (decided 12/24/2026).
 */
export type UndoneQuestOutcome = "RETURNS" | "SLOT_TAKEN";

/**
 * Checks completed quests again after one of the logs that counted toward them was edited or
 * deleted (docs/ACTIVITY_CATALOG.md, Log corrections). A quest that still reaches its target,
 * from anything done since it was picked, stays completed. One left short is undone. Pass the
 * non-deleted logs. When two undone quests held the same slot, the one picked last gets it.
 *
 * `stillComplete` names the log each quest is now paid by. It stays the one that finished it,
 * so a raised amount changes nothing, unless that log no longer counts or the edit changed when
 * something was done.
 */
export function settleEditedQuests(params: {
  quests: readonly (ActiveQuestInput & { finishedBy: string | null })[];
  logs: readonly ProgressLog[];
  /** The slots that hold an active quest. */
  activeSlots: readonly number[];
  /** The edit changed when the log was done. */
  timeChanged: boolean;
}): {
  progress: QuestSettlement["progress"];
  undone: { questId: string; outcome: UndoneQuestOutcome }[];
  stillComplete: { questId: string; finishedBy: string }[];
} {
  const taken = new Set(params.activeSlots);
  const progress: QuestSettlement["progress"] = [];
  const undone: { questId: string; outcome: UndoneQuestOutcome }[] = [];
  const stillComplete: { questId: string; finishedBy: string }[] = [];
  for (const quest of [...params.quests].sort((a, b) => b.pickedAt.getTime() - a.pickedAt.getTime())) {
    const result = questProgress(quest, params.logs);
    progress.push(progressEntry(quest, result, params.logs));
    if (result.complete) {
      const counts = qualifyingLogs({ ...quest, objective: quest.objective.activity, logs: params.logs });
      const keeps = !params.timeChanged && counts.some((l) => l.id === quest.finishedBy);
      stillComplete.push({ questId: quest.id, finishedBy: (keeps && quest.finishedBy) || finishingLog(result) });
      continue;
    }
    const { slotIndex } = quest;
    undone.push({ questId: quest.id, outcome: taken.has(slotIndex) ? "SLOT_TAKEN" : "RETURNS" });
    taken.add(slotIndex);
  }
  return { progress, undone, stillComplete };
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
