import "server-only";
import type { Activity, Prisma } from "@prisma/client";
import { standardQuestSlots } from "@/server/game/slots";
import { STANDARD_QUESTS } from "@/server/game/config";
import {
  dealOffer,
  dealReplacement,
  emptyQuestSlots,
  justCompletedGroups,
  standardQuestCandidates,
  type DealtCard,
  type EndedQuest,
  type QuestActivity,
  type Rng,
} from "@/server/game/quests";
import { fullPoolsToday } from "@/server/services/attributes";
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

/** Activity groups already in an active quest or another open offer for this character. */
async function excludedGroups(tx: Tx, characterId: string): Promise<Set<string>> {
  const [questObjectives, openCards] = await Promise.all([
    tx.questObjective.findMany({
      where: { quest: { characterId, status: "ACTIVE" } },
      select: { activity: { select: { activityGroup: true } } },
    }),
    tx.questCard.findMany({
      where: { active: true, offer: { characterId, status: "OPEN" } },
      select: { activity: { select: { activityGroup: true } } },
    }),
  ]);
  return new Set([...questObjectives, ...openCards].map((r) => r.activity.activityGroup));
}

/** The slot's latest completed and latest swapped quests, for justCompletedGroups. */
async function endedQuestsInSlot(tx: Tx, characterId: string, slotIndex: number): Promise<EndedQuest[]> {
  const select = {
    completedAt: true,
    swappedAt: true,
    objectives: { select: { activity: { select: { activityGroup: true } } } },
  } as const;
  const where = { characterId, kind: "STANDARD", slotIndex } as const;
  const [completed, swapped] = await Promise.all([
    tx.quest.findFirst({ where: { ...where, status: "COMPLETED" }, orderBy: { completedAt: "desc" }, select }),
    tx.quest.findFirst({ where: { ...where, status: "SWAPPED" }, orderBy: { swappedAt: "desc" }, select }),
  ]);
  const ended: EndedQuest[] = [];
  const groups = (q: NonNullable<typeof completed>) => q.objectives.map((o) => o.activity.activityGroup);
  if (completed?.completedAt) ended.push({ status: "COMPLETED", endedAt: completed.completedAt, activityGroups: groups(completed) });
  if (swapped?.swappedAt) ended.push({ status: "SWAPPED", endedAt: swapped.swappedAt, activityGroups: groups(swapped) });
  return ended;
}

/**
 * Everything needed to deal or reroll a card for one of this character's slots: the
 * candidate tiers (slotted skills first, then the same categories, then the whole
 * catalog), the mentor lines and the activity groups to leave out (already in use, or
 * the activity of the quest just completed in this slot). Activities whose load pool is full
 * today aren't candidates.
 */
export async function loadDealContext(tx: Tx, characterId: string, slotIndex: number, now: Date) {
  const slotted = await tx.skillSlot.findMany({
    where: { characterId },
    select: { skillId: true, skill: { select: { category: true } } },
  });
  const slottedSkillIds = new Set(slotted.map((s) => s.skillId));
  const slottedCategories = new Set<string>(slotted.map((s) => s.skill.category));

  const [candidates, mentorLines, inUse, ended, full] = await Promise.all([
    tx.activity.findMany({
      where: {
        active: true,
        intensity: "LIGHT",
        questKinds: { has: "STANDARD" },
      },
      include: { skill: { select: { name: true } } },
      orderBy: { code: "asc" }, // Stable order so the rng alone decides the cards.
    }),
    tx.mentorLine.findMany({ select: { id: true, category: true, status: true }, orderBy: { id: "asc" } }),
    excludedGroups(tx, characterId),
    endedQuestsInSlot(tx, characterId, slotIndex),
    fullPoolsToday(tx, characterId, now),
  ]);
  const excluded = new Set([...inUse, ...justCompletedGroups(ended)]);

  const { eligible, fallbacks } = standardQuestCandidates(
    candidates.map(toQuestActivity),
    slottedSkillIds,
    slottedCategories,
    full,
  );
  return {
    activityIdByCode: new Map(candidates.map((a) => [a.code, a.id])),
    eligible,
    fallbacks,
    mentorLines,
    excluded,
  };
}

/**
 * Deals and saves an offer for an empty Standard quest slot: 3 cards, or fewer when the
 * room check leaves too few activities. With none at all nothing is saved and null comes
 * back: the slot waits, and the first sheet load of a new day deals it (dealWaitingOffers).
 * The unique openSlotKey makes a second open offer for the same slot fail.
 */
export async function dealStandardOffer(
  tx: Tx,
  params: { characterId: string; slotIndex: number; now: Date; rng: Rng },
) {
  const { characterId, slotIndex, rng } = params;
  const context = await loadDealContext(tx, characterId, slotIndex, params.now);
  const cards = dealOffer({
    eligible: context.eligible,
    fallbacks: context.fallbacks,
    excludedGroups: context.excluded,
    mentorLines: context.mentorLines,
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
      cards: {
        create: cards.map((card, position) => ({
          position,
          activityId: context.activityIdByCode.get(card.activityCode)!,
          targetAmount: card.targetAmount,
          xpReward: card.xpReward,
          mentorLineId: card.mentorLineId,
          rerollsLeft: STANDARD_QUESTS.rerollsPerCard,
        })),
      },
    },
    select: { id: true, slotIndex: true },
  });
}

/** Swaps a card on show for a newly dealt one in the same position. */
export async function saveReplacementCard(
  tx: Tx,
  params: {
    replaced: { id: string; offerId: string; position: number };
    card: DealtCard;
    activityIdByCode: ReadonlyMap<string, string>;
    rerollsLeft: number;
    now: Date;
  },
) {
  const { replaced, card } = params;
  await tx.questCard.update({ where: { id: replaced.id }, data: { active: false } });
  await tx.questCard.create({
    data: {
      offerId: replaced.offerId,
      position: replaced.position,
      activityId: params.activityIdByCode.get(card.activityCode)!,
      targetAmount: card.targetAmount,
      xpReward: card.xpReward,
      mentorLineId: card.mentorLineId,
      rerollsLeft: params.rerollsLeft,
      dealtAt: params.now,
    },
  });
}

/**
 * Replaces every open card whose activity has been retired from the catalog (Q2: Water on
 * waking). The new card follows the dealing rules and keeps the old one's rerolls. A card
 * stays if there's nothing to deal, and pickCard refuses it. Returns how many were replaced.
 * The caller holds the character's lock.
 */
export async function replaceRetiredCards(
  tx: Tx,
  params: { characterId: string; now: Date; rng: Rng },
): Promise<number> {
  const { characterId, now, rng } = params;
  const offers = await tx.questOffer.findMany({
    where: { characterId, status: "OPEN", cards: { some: { active: true, activity: { active: false } } } },
    orderBy: { slotIndex: "asc" },
    include: {
      cards: {
        where: { active: true },
        orderBy: { position: "asc" },
        include: { activity: { select: { activityGroup: true, active: true } } },
      },
    },
  });
  let replaced = 0;
  for (const offer of offers) {
    for (const old of offer.cards.filter((c) => !c.activity.active)) {
      // Loaded for each card, so a card dealt a moment ago is left out too.
      const context = await loadDealContext(tx, characterId, offer.slotIndex, now);
      const card = dealReplacement({
        shownGroups: new Set(offer.cards.map((c) => c.activity.activityGroup)),
        excludedGroups: context.excluded,
        eligible: context.eligible,
        fallbacks: context.fallbacks,
        mentorLines: context.mentorLines,
        rng,
      });
      if (!card) continue;
      await saveReplacementCard(tx, {
        replaced: old,
        card,
        activityIdByCode: context.activityIdByCode,
        rerollsLeft: old.rerollsLeft,
        now,
      });
      replaced++;
    }
  }
  return replaced;
}

/**
 * Deals an offer for every Standard slot that has neither an active quest nor an open
 * offer: the slots the character's level has unlocked (the level never goes down, so
 * neither do the slots), plus any slot named in `alsoSlots` (a slot whose quest was just
 * completed). A slot is left empty only when today's full pools leave nothing to deal.
 */
export async function dealMissingOffers(
  tx: Tx,
  params: { characterId: string; level: number; alsoSlots?: readonly number[]; now: Date; rng: Rng },
): Promise<GameEvent[]> {
  const { characterId } = params;
  const [quests, offers] = await Promise.all([
    tx.quest.findMany({ where: { characterId, kind: "STANDARD", status: "ACTIVE" }, select: { slotIndex: true } }),
    tx.questOffer.findMany({ where: { characterId, kind: "STANDARD", status: "OPEN" }, select: { slotIndex: true } }),
  ]);
  const occupied = new Set([...quests, ...offers].map((r) => r.slotIndex));
  const levelSlots = standardQuestSlots(params.level);
  const toDeal = new Set(emptyQuestSlots(levelSlots, occupied));
  for (const slot of params.alsoSlots ?? []) if (!occupied.has(slot)) toDeal.add(slot);

  const events: GameEvent[] = [];
  for (const slotIndex of [...toDeal].sort((a, b) => a - b)) {
    const offer = await dealStandardOffer(tx, { characterId, slotIndex, now: params.now, rng: params.rng });
    if (offer) events.push({ type: "NEW_OFFER", slotIndex, offerId: offer.id });
  }
  return events;
}
