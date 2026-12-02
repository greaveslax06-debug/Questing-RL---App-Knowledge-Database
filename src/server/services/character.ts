import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { characterSummary, starterSkillSlots } from "@/server/game/character";
import { gameDayAt, type DaySchedule } from "@/server/game/gameDay";
import { skillProgress } from "@/server/game/levels";
import type { Rng } from "@/server/game/quests";
import { dealStandardOffer } from "@/server/services/offers";
import type { CreateCharacterInput } from "@/lib/character";
import type {
  ActiveQuestView,
  CharacterSheet,
  GameEvent,
  QuestOfferView,
  QuestSlotView,
  SkillSlotView,
} from "@/lib/types";

// Character creation and the character sheet (docs/CHARACTER_CREATION.md, M3 of
// docs/IMPLEMENTATION_SPEC.md). Every query is scoped to the signed-in user's id.

export type ServiceError = { ok: false; status: number; code: string; message: string };

const TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;

export async function hasCharacter(userId: string): Promise<boolean> {
  const found = await prisma.character.findUnique({ where: { userId }, select: { id: true } });
  return found !== null;
}

function characterExists(): ServiceError {
  return {
    ok: false,
    status: 409,
    code: "CHARACTER_EXISTS",
    message: "You already have a character. Your adventure continues on your character sheet.",
  };
}

/**
 * Creates the character, its five starter skill slots and the first quest offer, all in
 * one transaction. The client sends only choices; XP, levels and cards come from here.
 */
export async function createCharacter(
  userId: string,
  input: CreateCharacterInput,
  now: Date,
  rng: Rng,
): Promise<{ ok: true; character: CharacterSheet; events: GameEvent[] } | ServiceError> {
  let offer: { id: string; slotIndex: number };
  try {
    const result = await prisma.$transaction(async (tx) => {
      if (await tx.character.findUnique({ where: { userId }, select: { id: true } })) {
        return characterExists();
      }

      const picked = Object.values(input.starterSkills);
      const catalog = await tx.skill.findMany({
        where: { id: { in: picked } },
        select: { id: true, category: true },
      });
      const slots = starterSkillSlots(input.starterSkills, catalog);
      if (!slots.ok) {
        return {
          ok: false as const,
          status: 400,
          code: "INVALID_STARTER_SKILLS",
          message: "Choose one starter skill from each category.",
        };
      }

      const character = await tx.character.create({
        data: {
          userId,
          name: input.name,
          timeZone: input.timeZone,
          bedtime: input.bedtime,
          wakeTime: input.wakeTime,
          skillSlots: {
            create: slots.slots.map((s) => ({ slotIndex: s.slotIndex, skillId: s.skillId, assignedAt: now })),
          },
          // Level 0 until each skill's first log (firstLoggedAt stays null).
          skills: { create: slots.slots.map((s) => ({ skillId: s.skillId })) },
        },
        select: { id: true },
      });

      const dealt = await dealStandardOffer(tx, { characterId: character.id, slotIndex: 0, rng });
      return { ok: true as const, offer: dealt };
    }, TRANSACTION_OPTIONS);

    if (!result.ok) return result;
    offer = result.offer;
  } catch (error) {
    // Two creation requests at once: the unique userId lets only one through.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return characterExists();
    }
    throw error;
  }

  const character = await getCharacterSheet(userId, now);
  if (!character) throw new Error("Character missing right after creation");
  return {
    ok: true,
    character,
    events: [{ type: "NEW_OFFER", slotIndex: offer.slotIndex, offerId: offer.id }],
  };
}

/** Everything the character sheet shows, or null if the user has no character yet. */
export async function getCharacterSheet(userId: string, now: Date): Promise<CharacterSheet | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    include: {
      skillSlots: { include: { skill: true }, orderBy: { slotIndex: "asc" } },
      skills: true,
      offers: {
        where: { status: "OPEN", kind: "STANDARD" },
        include: {
          cards: {
            where: { active: true },
            orderBy: { position: "asc" },
            include: { activity: { include: { skill: true } }, mentorLine: true },
          },
        },
      },
      quests: {
        where: { status: "ACTIVE", kind: "STANDARD" },
        include: {
          objectives: {
            include: { activity: true, progress: { select: { amountCounted: true } } },
          },
        },
      },
      achievements: { include: { achievement: true }, orderBy: { unlockedAt: "desc" } },
    },
  });
  if (!character) return null;

  const summary = characterSummary(character.totalXp);

  const schedule: DaySchedule = {
    current: { timeZone: character.timeZone, bedtime: character.bedtime, wakeTime: character.wakeTime },
    pending:
      character.pendingEffectiveAt && character.pendingTimeZone
        ? {
            settings: {
              timeZone: character.pendingTimeZone,
              bedtime: character.pendingBedtime,
              wakeTime: character.pendingWakeTime,
            },
            effectiveAt: character.pendingEffectiveAt,
          }
        : null,
  };
  const day = gameDayAt(now, schedule);

  const skillXp = new Map(character.skills.map((s) => [s.skillId, s]));
  const skillSlots: SkillSlotView[] = character.skillSlots.map((slot) => {
    const owned = skillXp.get(slot.skillId);
    const unlocked = owned?.firstLoggedAt != null;
    return {
      slotIndex: slot.slotIndex,
      skillId: slot.skillId,
      name: slot.skill.name,
      category: slot.skill.category,
      unlocked,
      progress: skillProgress(owned?.totalXp ?? 0, unlocked),
    };
  });

  const questSlots: QuestSlotView[] = [];
  for (let slotIndex = 0; slotIndex < summary.standardQuestSlots; slotIndex++) {
    const quest = character.quests.find((q) => q.slotIndex === slotIndex);
    const offer = character.offers.find((o) => o.slotIndex === slotIndex);
    questSlots.push({
      slotIndex,
      quest: quest ? questView(quest) : null,
      offer: offer ? offerView(offer) : null,
    });
  }

  return {
    name: character.name,
    character: summary.progress,
    gameDate: day.gameDate,
    day: { timeZone: character.timeZone, bedtime: character.bedtime, wakeTime: character.wakeTime },
    skillSlots: { unlocked: summary.skillSlots, slots: skillSlots },
    questSlots,
    achievements: character.achievements.map((a) => ({
      code: a.achievement.code,
      title: a.achievement.title,
      unlockedAt: a.unlockedAt.toISOString(),
    })),
  };
}

type OfferRow = Prisma.QuestOfferGetPayload<{
  include: {
    cards: { include: { activity: { include: { skill: true } }; mentorLine: true } };
  };
}>;

function offerView(offer: OfferRow): QuestOfferView {
  return {
    id: offer.id,
    cards: offer.cards.map((card) => ({
      position: card.position,
      activityCode: card.activity.code,
      activityName: card.activity.name,
      skillName: card.activity.skill.name,
      category: card.activity.category,
      unit: card.activity.unit,
      targetAmount: card.targetAmount,
      xpReward: card.xpReward,
      rerollsLeft: card.rerollsLeft,
      mentor: { speaker: card.mentorLine.speaker, line: card.mentorLine.line },
    })),
  };
}

type QuestRow = Prisma.QuestGetPayload<{
  include: { objectives: { include: { activity: true; progress: { select: { amountCounted: true } } } } };
}>;

function questView(quest: QuestRow): ActiveQuestView {
  // Standard quests have exactly one objective.
  const objective = quest.objectives[0];
  const counted = objective.progress.reduce((sum, p) => sum + p.amountCounted, 0);
  return {
    id: quest.id,
    activityName: objective.activity.name,
    unit: objective.activity.unit,
    targetAmount: objective.targetAmount,
    progress: Math.min(counted, objective.targetAmount),
    xpReward: quest.xpReward,
    mentor: { speaker: quest.speaker, line: quest.flavorText },
  };
}
