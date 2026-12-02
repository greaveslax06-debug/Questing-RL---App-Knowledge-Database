import "server-only";
import type { Activity, Prisma } from "@prisma/client";
import { STANDARD_QUESTS } from "@/server/game/config";
import { dealOffer, standardQuestCandidates, type QuestActivity, type Rng } from "@/server/game/quests";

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
 * Deals and saves a 3-card offer for an empty Standard quest slot. The unique
 * openSlotKey makes a second open offer for the same slot fail.
 */
export async function dealStandardOffer(
  tx: Tx,
  params: { characterId: string; slotIndex: number; rng: Rng },
) {
  const { characterId, slotIndex, rng } = params;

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

  const byCode = new Map(candidates.map((a) => [a.code, a]));
  // Slotted skills first, then the same categories, then the whole catalog.
  const { eligible, fallbacks } = standardQuestCandidates(
    candidates.map(toQuestActivity),
    slottedSkillIds,
    slottedCategories,
  );
  const cards = dealOffer({
    eligible,
    fallbacks,
    excludedGroups: excluded,
    mentorLines,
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
          activityId: byCode.get(card.activityCode)!.id,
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
