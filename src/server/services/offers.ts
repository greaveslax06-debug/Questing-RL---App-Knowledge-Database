import "server-only";
import type { Activity, Prisma, QuestOffer } from "@prisma/client";
import { standardQuestSlots } from "@/server/game/slots";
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
  type QuestActivity,
  type Rng,
  type VersionRef,
} from "@/server/game/quests";
import { fullPoolsToday } from "@/server/services/attributes";
import { DAY_CLOCK_SELECT, dayState, gameDateToDb } from "@/server/services/day";
import type { GameEvent } from "@/lib/types";

// Dealing Standard quest offers (docs/QUEST_SYSTEM.md). Runs inside the caller's
// transaction so the offer is saved together with whatever emptied the slot.

type Tx = Prisma.TransactionClient;

export function toQuestActivity(a: Activity & { skill: { name: string } }): QuestActivity {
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
  };
}

/** "characterId:STANDARD:slotIndex": unique while an offer is open or a quest is active. */
export function openSlotKey(characterId: string, slotIndex: number) {
  return `${characterId}:STANDARD:${slotIndex}`;
}

/** The key of an open offer from an attribute or a skill, one of each at a time. */
export function sourceOfferKey(characterId: string, source: Exclude<CardSource, { kind: "RANDOM" }>) {
  return `${characterId}:STANDARD:${source.kind}:${source.kind === "SKILL" ? source.skillId : source.attribute}`;
}

/**
 * The offers that are open on a game date. A Random one stays until a card is picked. One from
 * an attribute or a skill lasts for its game date only (docs/QUEST_SYSTEM.md, Server Rules).
 */
export function openOffers(characterId: string, today: GameDate) {
  return {
    characterId,
    status: "OPEN",
    OR: [{ source: "RANDOM" }, { gameDate: gameDateToDb(today) }],
  } satisfies Prisma.QuestOfferWhereInput;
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

const VERSION = { select: { code: true, activityGroup: true } } as const;

/** What the character's active quests ask for. */
export async function activeQuestVersions(tx: Tx, characterId: string): Promise<VersionRef[]> {
  const objectives = await tx.questObjective.findMany({
    where: { quest: { characterId, status: "ACTIVE" } },
    select: { activity: VERSION },
  });
  return objectives.map((o) => o.activity);
}

/**
 * Every open card in every slot. A changed card gives its original quest too, which stays
 * reserved so Reset card always works. `exceptCardId` leaves one card out.
 */
export async function openCardVersions(
  tx: Tx,
  characterId: string,
  today: GameDate,
  exceptCardId?: string,
): Promise<VersionRef[]> {
  const cards = await tx.questCard.findMany({
    where: { active: true, offer: openOffers(characterId, today), id: { not: exceptCardId } },
    select: { activity: VERSION, changedActivity: VERSION },
  });
  return cards.flatMap((c) => (c.changedActivity ? [c.activity, c.changedActivity] : [c.activity]));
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

/** The slot's latest completed quest and its latest dropped or swapped one, for justCompletedGroups. */
async function endedQuestsInSlot(tx: Tx, characterId: string, slotIndex: number): Promise<EndedQuest[]> {
  const select = {
    status: true,
    completedAt: true,
    droppedAt: true,
    objectives: { select: { activity: { select: { activityGroup: true } } } },
  } as const;
  const where = { characterId, kind: "STANDARD", slotIndex } as const;
  const [completed, dropped] = await Promise.all([
    tx.quest.findFirst({ where: { ...where, status: "COMPLETED" }, orderBy: { completedAt: "desc" }, select }),
    tx.quest.findFirst({ where: { ...where, status: { in: ["DROPPED", "SWAPPED"] } }, orderBy: { droppedAt: "desc" }, select }),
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
async function loadChosen(
  tx: Tx,
  characterId: string,
  catalog: readonly QuestActivity[],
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
  /** Every version of every activity. */
  catalog: readonly QuestActivity[];
  activityIdByCode: ReadonlyMap<string, string>;
  mentorLines: readonly MentorLineRef[];
  slottedSkillIds: ReadonlySet<string>;
  chosen: ReadonlySet<string>;
  /** Load pools that are full today. */
  fullPools: ReadonlySet<LoadPool>;
};

export async function loadDealContext(
  tx: Tx,
  params: { characterId: string; now: Date; rng: Rng },
): Promise<DealContext> {
  const { characterId, now } = params;
  const [character, slots, activities, mentorLines, fullPools] = await Promise.all([
    tx.character.findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT }),
    tx.skillSlot.findMany({ where: { characterId }, select: { skillId: true } }),
    // Stable order so the rng alone decides the cards.
    tx.activity.findMany({ include: { skill: { select: { name: true } } }, orderBy: { code: "asc" } }),
    tx.mentorLine.findMany({ select: { id: true, category: true, status: true }, orderBy: { id: "asc" } }),
    fullPoolsToday(tx, characterId, now),
  ]);
  const catalog = activities.map(toQuestActivity);
  const slottedSkillIds = new Set(slots.map((s) => s.skillId));
  return {
    ...params,
    today: dayState(character, now).gameDate,
    catalog,
    activityIdByCode: new Map(activities.map((a) => [a.code, a.id])),
    mentorLines,
    slottedSkillIds,
    chosen: await loadChosen(tx, characterId, catalog, slottedSkillIds, now),
    fullPools,
  };
}

/** Where an offer's cards came from, so its rerolls draw from the same place. */
export function offerSource(offer: Pick<QuestOffer, "source" | "sourceAttribute" | "sourceSkillId">): CardSource {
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
  slotIndex: number,
  source: CardSource,
): Promise<CardCandidates> {
  const [activeQuests, openCards, ended] = await Promise.all([
    activeQuestVersions(tx, context.characterId),
    openCardVersions(tx, context.characterId, context.today),
    endedQuestsInSlot(tx, context.characterId, slotIndex),
  ]);
  return cardCandidates(source, { ...context, activeQuests, openCards, justCompleted: justCompletedGroups(ended) });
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
 * Deals and saves an offer from an attribute or a skill for an open slot, or null when there's
 * nothing to deal. The same attribute's or skill's offer from an earlier day is closed.
 */
export async function dealSourceOffer(
  tx: Tx,
  context: DealContext,
  slotIndex: number,
  source: Exclude<CardSource, { kind: "RANDOM" }>,
  candidates: CardCandidates,
) {
  const { characterId, mentorLines, rng } = context;
  const cards = dealOffer({ ...candidates, mentorLines, rng });
  if (cards.length === 0) return null;
  const key = sourceOfferKey(characterId, source);
  await tx.questOffer.updateMany({
    where: { openSlotKey: key },
    data: { status: "CLOSED", openSlotKey: null, closedAt: context.now },
  });
  return tx.questOffer.create({
    data: {
      characterId,
      slotIndex,
      kind: "STANDARD",
      status: "OPEN",
      openSlotKey: key,
      source: source.kind,
      sourceAttribute: source.kind === "ATTRIBUTE" ? source.attribute : null,
      sourceSkillId: source.kind === "SKILL" ? source.skillId : null,
      gameDate: gameDateToDb(context.today),
      createdAt: context.now,
      cards: { create: cards.map((card, position) => ({ position, ...cardColumns(context, card) })) },
    },
    select: { id: true, slotIndex: true },
  });
}

/**
 * Deals and saves a Random offer for an empty Standard quest slot: 3 cards, or fewer when the
 * room check leaves too few activities. With none at all nothing is saved and null comes
 * back: the slot waits, and the first sheet load of a new day deals it (dealWaitingOffers).
 * The unique openSlotKey makes a second open offer for the same slot fail.
 */
export async function dealStandardOffer(tx: Tx, context: DealContext, slotIndex: number) {
  const { characterId, mentorLines, rng } = context;
  const cards = dealOffer({
    ...(await slotCandidates(tx, context, slotIndex, { kind: "RANDOM" })),
    mentorLines,
    rng,
  });
  if (cards.length === 0) return null;

  return tx.questOffer.create({
    data: {
      characterId,
      slotIndex,
      kind: "STANDARD",
      status: "OPEN",
      openSlotKey: openSlotKey(characterId, slotIndex),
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

/**
 * Replaces every open card whose activity has been retired from the catalog (Q2: Water on
 * waking). The new card follows the dealing rules and uses none of the slot's rerolls. A card
 * stays if there's nothing to deal, and pickCard refuses it. Returns how many were replaced.
 * The caller holds the character's lock.
 */
export async function replaceRetiredCards(
  tx: Tx,
  params: { characterId: string; now: Date; rng: Rng },
): Promise<number> {
  const { characterId } = params;
  const { today } = await tx.character
    .findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT })
    .then((clock) => ({ today: dayState(clock, params.now).gameDate }));
  const activity = { select: { activityGroup: true, active: true } } as const;
  const offers = await tx.questOffer.findMany({
    where: openOffers(characterId, today),
    orderBy: { slotIndex: "asc" },
    include: {
      cards: { where: { active: true }, orderBy: { position: "asc" }, include: { activity, changedActivity: activity } },
    },
  });
  const isRetired = (card: (typeof offers)[number]["cards"][number]) => !cardNow(card).activity.active;
  if (!offers.some((o) => o.cards.some(isRetired))) return 0;
  const context = await loadDealContext(tx, params);
  let replaced = 0;
  for (const offer of offers) {
    for (const old of offer.cards.filter(isRetired)) {
      const card = dealReplacement({
        ...(await slotCandidates(tx, context, offer.slotIndex, offerSource(offer))),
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
 * Deals a Random offer for every Standard slot that has neither an active quest nor an open
 * Random offer: the slots the character's level has unlocked (the level never goes down, so
 * neither do the slots), plus any slot named in `alsoSlots` (a slot whose quest was just
 * completed, dropped or swapped). A slot is left empty only when today's full pools leave nothing to deal.
 */
export async function dealMissingOffers(
  tx: Tx,
  params: { characterId: string; level: number; alsoSlots?: readonly number[]; now: Date; rng: Rng },
): Promise<GameEvent[]> {
  const { characterId } = params;
  const [quests, offers] = await Promise.all([
    tx.quest.findMany({ where: { characterId, kind: "STANDARD", status: "ACTIVE" }, select: { slotIndex: true } }),
    tx.questOffer.findMany({
      where: { characterId, kind: "STANDARD", status: "OPEN", source: "RANDOM" },
      select: { slotIndex: true },
    }),
  ]);
  const occupied = new Set([...quests, ...offers].map((r) => r.slotIndex));
  const levelSlots = standardQuestSlots(params.level);
  const toDeal = new Set(emptyQuestSlots(levelSlots, occupied));
  for (const slot of params.alsoSlots ?? []) if (!occupied.has(slot)) toDeal.add(slot);

  // Every log action comes through here, usually with nothing to deal.
  if (toDeal.size === 0) return [];
  const context = await loadDealContext(tx, { characterId, now: params.now, rng: params.rng });
  const events: GameEvent[] = [];
  for (const slotIndex of [...toDeal].sort((a, b) => a - b)) {
    const offer = await dealStandardOffer(tx, context, slotIndex);
    if (offer) events.push({ type: "NEW_OFFER", slotIndex, offerId: offer.id });
  }
  return events;
}
