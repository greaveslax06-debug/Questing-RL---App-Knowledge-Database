import "server-only";
import type { Activity, Prisma } from "@prisma/client";
import { characterSummary } from "@/server/game/character";
import { STANDARD_QUESTS } from "@/server/game/config";
import {
  dealOffer,
  emptyQuestSlots,
  standardQuestCandidates,
  type QuestActivity,
  type Rng,
} from "@/server/game/quests";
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
    skillId: a.skillId,
    skillName: a.skill.name,
    unit: a.unit,
    defaultAmount: a.defaultAmount,
    intensityScore: a.intensityScore,
    questKinds: a.questKinds,
    versionsDifferBy: a.versionsDifferBy,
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

/**
 * Everything needed to deal or reroll a card for this character: the candidate tiers
 * (slotted skills first, then the same categories, then the whole catalog), the mentor
 * lines and the activity groups already in use.
 */
export async function loadDealContext(tx: Tx, characterId: string) {
  const slotted = await tx.skillSlot.findMany({
    where: { characterId },
    select: { skillId: true, skill: { select: { category: true } } },
  });
  const slottedSkillIds = new Set(slotted.map((s) => s.skillId));
  const slottedCategories = new Set<string>(slotted.map((s) => s.skill.category));

  const [candidates, mentorLines, excluded] = await Promise.all([
    tx.activity.findMany({
      where: {
        active: true,
        intensity: "LIGHT",
        questKinds: { has: "STANDARD" },
      },
      include: { skill: { select: { name: true } } },
      orderBy: { code: "asc" }, // Stable order so the rng alone decides the cards.
    }),
    tx.mentorLine.findMany({ select: { id: true, category: true }, orderBy: { id: "asc" } }),
    excludedGroups(tx, characterId),
  ]);

  const { eligible, fallbacks } = standardQuestCandidates(
    candidates.map(toQuestActivity),
    slottedSkillIds,
    slottedCategories,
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
 * Deals and saves a 3-card offer for an empty Standard quest slot. The unique
 * openSlotKey makes a second open offer for the same slot fail.
 */
export async function dealStandardOffer(
  tx: Tx,
  params: { characterId: string; slotIndex: number; rng: Rng },
) {
  const { characterId, slotIndex, rng } = params;
  const context = await loadDealContext(tx, characterId);
  const cards = dealOffer({
    eligible: context.eligible,
    fallbacks: context.fallbacks,
    excludedGroups: context.excluded,
    mentorLines: context.mentorLines,
    rng,
  });
  if (cards.length === 0) {
    throw new Error(`No quest cards could be dealt for character ${characterId}, slot ${slotIndex}`);
  }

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

/**
 * Deals an offer for every Standard slot that has neither an active quest nor an open
 * offer: the slots the character's level has unlocked, plus any slot named in
 * `alsoSlots` (a slot whose quest was just completed, which keeps its slot even if a
 * correction lowered the level). An empty slot always has an offer waiting.
 */
export async function dealMissingOffers(
  tx: Tx,
  params: { characterId: string; totalXp: number; alsoSlots?: readonly number[]; rng: Rng },
): Promise<GameEvent[]> {
  const { characterId } = params;
  const [quests, offers] = await Promise.all([
    tx.quest.findMany({ where: { characterId, kind: "STANDARD", status: "ACTIVE" }, select: { slotIndex: true } }),
    tx.questOffer.findMany({ where: { characterId, kind: "STANDARD", status: "OPEN" }, select: { slotIndex: true } }),
  ]);
  const occupied = new Set([...quests, ...offers].map((r) => r.slotIndex));
  const levelSlots = characterSummary(params.totalXp).standardQuestSlots;
  const toDeal = new Set(emptyQuestSlots(levelSlots, occupied));
  for (const slot of params.alsoSlots ?? []) if (!occupied.has(slot)) toDeal.add(slot);

  const events: GameEvent[] = [];
  for (const slotIndex of [...toDeal].sort((a, b) => a - b)) {
    const offer = await dealStandardOffer(tx, { characterId, slotIndex, rng: params.rng });
    events.push({ type: "NEW_OFFER", slotIndex, offerId: offer.id });
  }
  return events;
}
