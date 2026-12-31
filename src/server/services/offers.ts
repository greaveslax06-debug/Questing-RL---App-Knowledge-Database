import "server-only";
import type { Activity, Prisma, QuestOffer } from "@prisma/client";
import { eliteCardCandidates, eliteObjective, waitingEliteSlots, type EliteActivity } from "@/server/game/elite";
import { cardsPerOffer, eliteQuestSlots, standardQuestSlots } from "@/server/game/slots";
import { BUILT_ATTRIBUTES, type LoadPool } from "@/server/game/config";
import type { GameDate } from "@/server/game/gameDay";
import {
  cardCandidates,
  chosenGroups,
  dealOffer,
  dealReplacement,
  emptyQuestSlots,
  justCompletedGroups,
  type CardCandidates,
  type CardSource,
  type DealtCard,
  type EndedQuest,
  type MentorLineRef,
  type Rng,
  type VersionRef,
} from "@/server/game/quests";
import type { QuestSlot } from "@/server/game/settle";
import { fullPoolsToday } from "@/server/services/attributes";
import { visibleTo } from "@/server/services/catalog";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import type { GameEvent } from "@/lib/types";

// Dealing quest offers, Standard and Elite (docs/QUEST_SYSTEM.md). Runs inside the caller's
// transaction so the offer is saved together with whatever emptied the slot.

type Tx = Prisma.TransactionClient;

export function toQuestActivity(a: Activity & { skill: { name: string } }): EliteActivity {
  return {
    code: a.code,
    activityGroup: a.activityGroup,
    intensity: a.intensity,
    category: a.category,
    specialization: a.specialization,
    skillId: a.skillId,
    skillName: a.skill.name,
    unit: a.unit,
    defaultAmount: a.defaultAmount,
    maxAmountPerLog: a.maxAmountPerLog,
    intensityScore: a.intensityScore,
    attribute: a.attribute,
    questKinds: a.questKinds,
    versionsDifferBy: a.versionsDifferBy,
    randomPool: a.randomPool,
    active: a.active,
    eliteTarget:
      a.eliteTarget === "SESSIONS" && a.eliteSessions !== null
        ? { kind: "SESSIONS", sessions: a.eliteSessions }
        : a.eliteTarget === "PROJECT"
          ? { kind: "PROJECT" }
          : null,
    relatedActivities: a.relatedActivities,
    ownActivityId: a.ownActivityId,
    likeGroup: a.likeGroup,
  };
}

/** A quest's objectives, its own activity first. */
export const OBJECTIVE_ORDER = { position: "asc" } as const;

/** The sessions an Elite quest of an activity asks for, or null for a project. */
export function eliteSessions(activity: EliteActivity): number | null {
  const { target } = eliteObjective(activity);
  return target.kind === "SESSIONS" ? target.sessions : null;
}

/** "characterId:kind:slotIndex": unique while an offer is open or a quest is active. */
export function openSlotKey(characterId: string, { kind, slotIndex }: QuestSlot) {
  return `${characterId}:${kind}:${slotIndex}`;
}

/** The key of an open offer the player asked for, one of each at a time for each kind of quest. */
export function sourceOfferKey(
  characterId: string,
  kind: QuestSlot["kind"],
  source: Exclude<CardSource, { kind: "RANDOM" }>,
) {
  return `${characterId}:${kind}:${source.kind}:${sourceId(source)}`;
}

function sourceId(source: Exclude<CardSource, { kind: "RANDOM" }>): string {
  switch (source.kind) {
    case "ATTRIBUTE":
      return source.attribute;
    case "SKILL":
      return source.skillId;
    case "OWN":
      return source.ownActivityId;
  }
}

/** What a card asks for now: the player's change to it, or the quest it was dealt with. */
export function cardNow<A>(card: {
  activity: A;
  targetAmount: number;
  xpReward: number;
  changedActivity: A | null;
  changedTargetAmount: number | null;
  changedXpReward: number | null;
}): { activity: A; targetAmount: number; xpReward: number; modified: boolean } {
  const { changedActivity, changedTargetAmount, changedXpReward } = card;
  if (changedActivity === null || changedTargetAmount === null || changedXpReward === null) {
    return { activity: card.activity, targetAmount: card.targetAmount, xpReward: card.xpReward, modified: false };
  }
  return { activity: changedActivity, targetAmount: changedTargetAmount, xpReward: changedXpReward, modified: true };
}

/**
 * The mentor line a card shows: the one its change to another category gave it, or the one it
 * was dealt with. Resetting the card clears the first.
 */
export function mentorLineNow<L>(card: { mentorLine: L; changedMentorLine: L | null }): L {
  return card.changedMentorLine ?? card.mentorLine;
}

const VERSION = { select: { code: true, activityGroup: true } } as const;

/**
 * What the character's active quests ask for, for dealing cards: none is dealt for any of it.
 * `ownOnly` leaves out the activities an upgrade added to an Elite quest, for picking one: a card
 * already on show for those can still be picked, and a log then counts toward both quests.
 */
export async function activeQuestVersions(tx: Tx, characterId: string, ownOnly = false): Promise<VersionRef[]> {
  const objectives = await tx.questObjective.findMany({
    where: { quest: { characterId, status: "ACTIVE" }, ...(ownOnly && { position: 0 }) },
    select: { activity: VERSION },
  });
  return objectives.map((o) => o.activity);
}

/**
 * Every open card in every slot of each kind. A changed card gives its original quest too, which
 * stays reserved so Reset card always works. `exceptCardId` leaves one card out.
 */
export async function openCardVersions(
  tx: Tx,
  characterId: string,
  exceptCardId?: string,
): Promise<{ standard: VersionRef[]; elite: VersionRef[] }> {
  const cards = await tx.questCard.findMany({
    where: { active: true, offer: { characterId, status: "OPEN" }, id: { not: exceptCardId } },
    select: { activity: VERSION, changedActivity: VERSION, offer: { select: { kind: true } } },
  });
  const versions = (kind: QuestSlot["kind"]) =>
    cards
      .filter((c) => c.offer.kind === kind)
      .flatMap((c) => (c.changedActivity ? [c.activity, c.changedActivity] : [c.activity]));
  return { standard: versions("STANDARD"), elite: versions("ELITE") };
}

/** The activities picked as a modified quest on a game date, whatever became of the quest since. */
export async function modifiedGroupsOn(
  tx: Pick<Tx, "questObjective">,
  characterId: string,
  gameDate: GameDate,
): Promise<Set<string>> {
  const objectives = await tx.questObjective.findMany({
    where: {
      quest: { characterId, pickedOn: gameDateToDb(gameDate), card: { changedActivityId: { not: null } } },
    },
    select: { activity: { select: { activityGroup: true } } },
  });
  return new Set(objectives.map((o) => o.activity.activityGroup));
}

/** The slot's latest completed quest and its latest one that ended another way, for justCompletedGroups. */
async function endedQuestsInSlot(tx: Tx, characterId: string, slot: QuestSlot): Promise<EndedQuest[]> {
  const select = {
    status: true,
    completedAt: true,
    droppedAt: true,
    // Its own activity, not the ones an upgrade added.
    objectives: { where: { position: 0 }, select: { activity: { select: { activityGroup: true } } } },
  } as const;
  const where = { characterId, kind: slot.kind, slotIndex: slot.slotIndex };
  const [completed, dropped] = await Promise.all([
    tx.quest.findFirst({ where: { ...where, status: "COMPLETED" }, orderBy: { completedAt: "desc" }, select }),
    tx.quest.findFirst({
      where: { ...where, status: { in: ["DROPPED", "SWAPPED", "EXPIRED"] } },
      orderBy: { droppedAt: "desc" },
      select,
    }),
  ]);
  const ended: EndedQuest[] = [];
  const groups = (q: NonNullable<typeof completed>) => q.objectives.map((o) => o.activity.activityGroup);
  if (completed?.completedAt) ended.push({ status: "COMPLETED", endedAt: completed.completedAt, activityGroups: groups(completed) });
  if (dropped?.droppedAt) ended.push({ status: "DROPPED", endedAt: dropped.droppedAt, activityGroups: groups(dropped) });
  return ended;
}

/**
 * The activities that wait to be chosen and that this player has chosen: logged, or in a
 * skill slot. New ones are saved, so an activity stays chosen from then on.
 */
export async function loadChosen(
  tx: Tx,
  characterId: string,
  catalog: readonly EliteActivity[],
  slottedSkillIds: ReadonlySet<string>,
  now: Date,
): Promise<Set<string>> {
  const [saved, logged] = await Promise.all([
    tx.chosenActivity.findMany({ where: { characterId }, select: { activityGroup: true } }),
    tx.activity.findMany({
      where: { randomPool: "CHOSEN", logs: { some: { characterId, deletedAt: null } } },
      distinct: ["activityGroup"],
      select: { activityGroup: true },
    }),
  ]);
  const before = new Set(saved.map((s) => s.activityGroup));
  const chosen = chosenGroups({
    catalog,
    loggedGroups: logged.map((a) => a.activityGroup),
    slottedSkillIds,
    changedIntoGroups: before,
  });
  const added = [...chosen].filter((group) => !before.has(group));
  if (added.length > 0) {
    await tx.chosenActivity.createMany({
      data: added.map((activityGroup) => ({ characterId, activityGroup, chosenAt: now })),
      skipDuplicates: true,
    });
  }
  return chosen;
}

/** What dealing cards needs that's the same for all of a character's slots. */
export type DealContext = {
  characterId: string;
  /** The game date new cards are dealt on. */
  today: GameDate;
  now: Date;
  rng: Rng;
  /** Every version of every activity, the player's own included. */
  catalog: readonly EliteActivity[];
  activityIdByCode: ReadonlyMap<string, string>;
  mentorLines: readonly MentorLineRef[];
  slottedSkillIds: ReadonlySet<string>;
  chosen: ReadonlySet<string>;
  /** Load pools that are full today. */
  fullPools: ReadonlySet<LoadPool>;
  /** How many cards an offer deals at the character's level. */
  offerSize: number;
};

export type DealParams = {
  characterId: string;
  level: number;
  now: Date;
  rng: Rng;
  /** Deal nothing for this skill: the one just swapped out of its slot (replaceSkillCards). */
  withoutSkillId?: string;
};

export async function loadDealContext(
  tx: Tx,
  params: DealParams,
): Promise<DealContext> {
  const { characterId, level, now, rng, withoutSkillId } = params;
  const [character, slots, activities, mentorLines, fullPools] = await Promise.all([
    tx.character.findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT }),
    tx.skillSlot.findMany({ where: { characterId }, select: { skillId: true } }),
    // Stable order so the rng alone decides the cards.
    tx.activity.findMany({
      where: visibleTo(characterId),
      include: { skill: { select: { name: true } } },
      orderBy: { code: "asc" },
    }),
    tx.mentorLine.findMany({ select: { id: true, category: true, status: true }, orderBy: { id: "asc" } }),
    fullPoolsToday(tx, characterId, now),
  ]);
  const catalog = activities.map(toQuestActivity);
  const slottedSkillIds = new Set(slots.map((s) => s.skillId));
  return {
    characterId,
    now,
    rng,
    offerSize: cardsPerOffer(level),
    today: dayState(character, now).gameDate,
    catalog: catalog.filter((a) => a.skillId !== withoutSkillId),
    activityIdByCode: new Map(activities.map((a) => [a.code, a.id])),
    mentorLines,
    slottedSkillIds,
    chosen: await loadChosen(tx, characterId, catalog, slottedSkillIds, now),
    fullPools,
  };
}

/** Where an offer's cards came from, so its rerolls draw from the same place. */
export function offerSource(
  offer: Pick<QuestOffer, "source" | "sourceAttribute" | "sourceSkillId" | "sourceOwnActivityId">,
): CardSource {
  if (offer.source === "OWN" && offer.sourceOwnActivityId) return { kind: "OWN", ownActivityId: offer.sourceOwnActivityId };
  if (offer.source === "SKILL" && offer.sourceSkillId) return { kind: "SKILL", skillId: offer.sourceSkillId };
  const attribute = BUILT_ATTRIBUTES.find((a) => a === offer.sourceAttribute);
  if (offer.source === "ATTRIBUTE" && attribute) return { kind: "ATTRIBUTE", attribute };
  return { kind: "RANDOM" };
}

/**
 * What a card for one slot can be dealt from right now. Read again for each slot or card,
 * because the cards just dealt are taken.
 */
export async function slotCandidates(
  tx: Tx,
  context: DealContext,
  slot: QuestSlot,
  source: CardSource,
): Promise<CardCandidates> {
  const [activeQuests, openCards, ended] = await Promise.all([
    activeQuestVersions(tx, context.characterId),
    openCardVersions(tx, context.characterId),
    endedQuestsInSlot(tx, context.characterId, slot),
  ]);
  const shared = { ...context, activeQuests, justCompleted: justCompletedGroups(ended) };
  return slot.kind === "ELITE"
    ? eliteCardCandidates(source, { ...shared, openCards })
    : cardCandidates(source, { ...shared, openCards: [...openCards.standard, ...openCards.elite] });
}

function cardColumns(context: DealContext, card: DealtCard) {
  return {
    activityId: context.activityIdByCode.get(card.activityCode)!,
    targetAmount: card.targetAmount,
    xpReward: card.xpReward,
    mentorLineId: card.mentorLineId,
    dealtAt: context.now,
    dealtOn: gameDateToDb(context.today),
  };
}

/**
 * Deals and saves an offer from an attribute, a skill or the player's own activity for an open slot, or
 * null when there's nothing to deal. Each has one open offer of each kind at most, which the
 * unique openSlotKey guarantees.
 */
export async function dealSourceOffer(
  tx: Tx,
  context: DealContext,
  { kind, slotIndex }: QuestSlot,
  source: Exclude<CardSource, { kind: "RANDOM" }>,
  candidates: CardCandidates,
) {
  const { characterId, mentorLines, rng } = context;
  const cards = dealOffer({ ...candidates, mentorLines, rng, count: context.offerSize });
  if (cards.length === 0) return null;
  return tx.questOffer.create({
    data: {
      characterId,
      slotIndex,
      kind,
      status: "OPEN",
      openSlotKey: sourceOfferKey(characterId, kind, source),
      source: source.kind,
      sourceAttribute: source.kind === "ATTRIBUTE" ? source.attribute : null,
      sourceSkillId: source.kind === "SKILL" ? source.skillId : null,
      sourceOwnActivityId: source.kind === "OWN" ? source.ownActivityId : null,
      gameDate: gameDateToDb(context.today),
      createdAt: context.now,
      cards: { create: cards.map((card, position) => ({ position, ...cardColumns(context, card) })) },
    },
    select: { id: true, slotIndex: true },
  });
}

/**
 * Deals and saves a Random offer for an empty quest slot: 3 cards (4 from Level 11), or fewer when the
 * room check leaves a Standard slot too few activities. With none at all nothing is saved and
 * null comes back: the slot waits, and a later sheet load deals it (settleSlots).
 * The unique openSlotKey makes a second open offer for the same slot fail.
 */
export async function dealRandomOffer(tx: Tx, context: DealContext, slot: QuestSlot) {
  const { characterId, mentorLines, rng } = context;
  const cards = dealOffer({
    ...(await slotCandidates(tx, context, slot, { kind: "RANDOM" })),
    mentorLines,
    rng,
    count: context.offerSize,
  });
  if (cards.length === 0) return null;

  return tx.questOffer.create({
    data: {
      characterId,
      slotIndex: slot.slotIndex,
      kind: slot.kind,
      status: "OPEN",
      openSlotKey: openSlotKey(characterId, slot),
      source: "RANDOM",
      gameDate: gameDateToDb(context.today),
      createdAt: context.now,
      cards: { create: cards.map((card, position) => ({ position, ...cardColumns(context, card) })) },
    },
    select: { id: true, slotIndex: true },
  });
}

/** Puts a newly dealt card at a position of an open offer, in place of the card on show there, if any. */
export async function saveCard(
  tx: Tx,
  context: DealContext,
  params: { offerId: string; position: number; card: DealtCard },
) {
  const { offerId, position, card } = params;
  await tx.questCard.updateMany({ where: { offerId, position, active: true }, data: { active: false } });
  await tx.questCard.create({ data: { offerId, position, ...cardColumns(context, card) } });
}

/** Whether a card's quest has left the catalog: its activity is retired, or can't be Elite any more. */
export function cardIsRetired(kind: QuestSlot["kind"], activity: Pick<Activity, "active" | "eliteTarget">): boolean {
  return !activity.active || (kind === "ELITE" && activity.eliteTarget === null);
}

/**
 * Replaces every open card whose activity has been retired from the catalog (Q2: Water on
 * waking). A card that stays is refused by pickCard. Returns how many were replaced.
 */
export function replaceRetiredCards(tx: Tx, params: DealParams): Promise<number> {
  return replaceOpenCards(tx, params, cardIsRetired);
}

/**
 * Clears a skill's unpicked cards once it has been swapped out of its slot (docs/QUEST_SYSTEM.md,
 * Running a Quest). An offer created from the skill goes away, because its slot's Random cards are
 * already beside it (decided 12/28/2026). A slot without any gets some. Any other card for the
 * skill is replaced from the same place as its offer's others, by what it asks for now, so one the
 * player changed into the skill goes too. No new card is for the skill, and no reroll is used.
 * The caller holds the character's lock and has saved the new skill in the slot.
 */
export async function replaceSkillCards(tx: Tx, params: Omit<DealParams, "withoutSkillId"> & { skillId: string }): Promise<void> {
  const { skillId, characterId, now } = params;
  await tx.questOffer.updateMany({
    where: { characterId, status: "OPEN", source: "SKILL", sourceSkillId: skillId },
    data: { status: "CLOSED", openSlotKey: null, closedAt: now },
  });
  const dealing = { characterId, level: params.level, now, rng: params.rng, withoutSkillId: skillId };
  await replaceOpenCards(tx, dealing, (_, activity) => activity.skillId === skillId);
  await dealMissingOffers(tx, dealing);
}

/**
 * Replaces the open cards that `mustGo` picks out, by what each asks for now. A new card follows
 * the dealing rules and uses none of the slot's rerolls. A card stays if there's nothing to deal.
 * Returns how many were replaced. The caller holds the character's lock.
 */
async function replaceOpenCards(
  tx: Tx,
  params: DealParams,
  mustGo: (kind: QuestSlot["kind"], activity: Pick<Activity, "active" | "eliteTarget" | "skillId">) => boolean,
): Promise<number> {
  const { characterId } = params;
  const activity = { select: { activityGroup: true, active: true, eliteTarget: true, skillId: true } } as const;
  const offers = await tx.questOffer.findMany({
    where: { characterId, status: "OPEN" },
    orderBy: { slotIndex: "asc" },
    include: {
      cards: { where: { active: true }, orderBy: { position: "asc" }, include: { activity, changedActivity: activity } },
    },
  });
  type Offer = (typeof offers)[number];
  const leaving = (o: Offer) => o.cards.filter((c) => mustGo(o.kind, cardNow(c).activity));
  if (!offers.some((o) => leaving(o).length > 0)) return 0;
  const context = await loadDealContext(tx, params);
  let replaced = 0;
  for (const offer of offers) {
    for (const old of leaving(offer)) {
      const card = dealReplacement({
        ...(await slotCandidates(tx, context, offer, offerSource(offer))),
        shownGroups: new Set(offer.cards.map((c) => cardNow(c).activity.activityGroup)),
        mentorLines: context.mentorLines,
        rng: context.rng,
      });
      if (!card) continue;
      await saveCard(tx, context, { offerId: offer.id, position: old.position, card });
      replaced++;
    }
  }
  return replaced;
}

/**
 * The Elite slots still waiting for new cards after a completed quest, with the game date they
 * come (docs/QUEST_SYSTEM.md, Completion). The date is on the completed quest, so undoing the quest
 * cancels the wait.
 */
export async function eliteSlotWaits(
  db: Pick<Tx, "quest">,
  characterId: string,
  today: GameDate,
): Promise<Map<number, GameDate>> {
  const completed = await db.quest.findMany({
    where: { characterId, kind: "ELITE", status: "COMPLETED", nextCardsOn: { gt: gameDateToDb(today) } },
    select: { slotIndex: true, nextCardsOn: true },
  });
  return waitingEliteSlots(
    completed.map((q) => ({ slotIndex: q.slotIndex, nextCardsOn: q.nextCardsOn && gameDateFromDb(q.nextCardsOn) })),
    today,
  );
}

/**
 * Deals a Random offer for every slot that has neither an active quest nor an open Random offer:
 * the Standard and Elite slots the character's level has unlocked (the level never goes down, so
 * neither do the slots), plus any Standard slot named in `alsoSlots` (one whose quest was just
 * completed, dropped or swapped). An Elite slot in its wait after a completed quest is left
 * alone. A Standard slot is left empty when today's full pools leave nothing to deal.
 */
export async function dealMissingOffers(
  tx: Tx,
  params: DealParams & { alsoSlots?: readonly number[] },
): Promise<GameEvent[]> {
  const { characterId, level, now } = params;
  const select = { kind: true, slotIndex: true } as const;
  const [quests, offers] = await Promise.all([
    tx.quest.findMany({ where: { characterId, status: "ACTIVE" }, select }),
    tx.questOffer.findMany({ where: { characterId, status: "OPEN", source: "RANDOM" }, select }),
  ]);
  const occupied = (kind: QuestSlot["kind"]) =>
    new Set([...quests, ...offers].filter((r) => r.kind === kind).map((r) => r.slotIndex));
  const taken = occupied("STANDARD");
  const standard = new Set(emptyQuestSlots(standardQuestSlots(level), taken));
  for (const slot of params.alsoSlots ?? []) if (!taken.has(slot)) standard.add(slot);
  const elite = await openEliteSlots(tx, { characterId, level, now, occupied: occupied("ELITE") });
  const toDeal: QuestSlot[] = [
    ...[...standard].sort((a, b) => a - b).map((slotIndex) => ({ kind: "STANDARD" as const, slotIndex })),
    ...elite.map((slotIndex) => ({ kind: "ELITE" as const, slotIndex })),
  ];

  // Every log action comes through here, usually with nothing to deal.
  if (toDeal.length === 0) return [];
  const context = await loadDealContext(tx, params);
  const events: GameEvent[] = [];
  for (const slot of toDeal) {
    const offer = await dealRandomOffer(tx, context, slot);
    if (offer) events.push({ type: "NEW_OFFER", kind: slot.kind, slotIndex: slot.slotIndex, offerId: offer.id });
  }
  return events;
}

/** The Elite slots that are open: not in `occupied`, and not waiting after a completed quest. */
export async function openEliteSlots(
  tx: Tx,
  params: { characterId: string; level: number; now: Date; occupied: ReadonlySet<number> },
): Promise<number[]> {
  const { characterId, now } = params;
  const empty = emptyQuestSlots(eliteQuestSlots(params.level), params.occupied);
  if (empty.length === 0) return [];
  const character = await tx.character.findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT });
  const waits = await eliteSlotWaits(tx, characterId, dayState(character, now).gameDate);
  return empty.filter((slotIndex) => !waits.has(slotIndex));
}
