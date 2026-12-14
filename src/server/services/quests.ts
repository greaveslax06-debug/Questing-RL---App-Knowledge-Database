import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { cardAtPosition, rerollCard, type Rng } from "@/server/game/quests";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayState, gameDateToDb } from "@/server/services/day";
import { loadDealContext, openSlotKey } from "@/server/services/offers";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import type { CharacterResponse, GameEvent } from "@/lib/types";

// Picking and rerolling quest cards (docs/QUEST_SYSTEM.md, Choosing a Quest and Server
// Rules). The client sends only the offer and a card position; the server decides the
// cards, rerolls left and rewards. Each action locks the character row so two requests
// at once can't both use the same reroll or both fill the slot.

type Result = { ok: true; response: CharacterResponse } | ServiceError;

async function runQuestAction(userId: string, now: Date, action: (tx: Tx) => Promise<void>): Promise<Result> {
  try {
    await prisma.$transaction(action, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    // The unique activeSlotKey or cardId: the slot was filled by another request.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, status: 409, code: "SLOT_FILLED", message: "That quest slot is already filled." };
    }
    throw error;
  }
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after a quest action");
  return { ok: true, response: { character, events } };
}

/** The character's open offer with its cards on show, or "not found". */
async function openOffer(tx: Tx, characterId: string, offerId: string) {
  const offer = await tx.questOffer.findFirst({
    where: { id: offerId, characterId, status: "OPEN" },
    include: {
      cards: {
        where: { active: true },
        include: { activity: { select: { activityGroup: true } }, mentorLine: true },
      },
    },
  });
  if (!offer) refuse(404, "OFFER_NOT_FOUND", "That quest offer isn't open any more.");
  return offer;
}

function noCard(): never {
  refuse(404, "CARD_NOT_FOUND", "There's no card in that position.");
}

/**
 * Picks a card: it becomes the slot's active quest and the other cards are discarded.
 * Only logs made after this moment count toward it, and none for an earlier game date.
 */
export function pickCard(userId: string, offerId: string, position: number, now: Date) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const offer = await openOffer(tx, character.id, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();

    await tx.questOffer.update({
      where: { id: offer.id },
      data: { status: "PICKED", openSlotKey: null, closedAt: now },
    });
    await tx.quest.create({
      data: {
        characterId: character.id,
        slotIndex: offer.slotIndex,
        kind: "STANDARD",
        cardId: card.id,
        status: "ACTIVE",
        activeSlotKey: openSlotKey(character.id, offer.slotIndex),
        xpReward: card.xpReward,
        flavorText: card.mentorLine.line,
        speaker: card.mentorLine.speaker,
        pickedAt: now,
        pickedOn: gameDateToDb(dayState(character, now).gameDate),
        objectives: { create: { activityId: card.activityId, targetAmount: card.targetAmount } },
      },
    });
  });
}

/**
 * Rerolls one card. The new card can't repeat the activity it replaces, any card on
 * show, or an activity already in a quest or another open offer, and its load pool has room
 * left today. Its XP is rolled again and it keeps the replaced card's rerolls left, minus one.
 */
export function rerollOfferCard(userId: string, offerId: string, position: number, now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const offer = await openOffer(tx, character.id, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();
    if (card.rerollsLeft <= 0) {
      refuse(409, "NO_REROLLS_LEFT", "That card has already been rerolled. Pick it, or try another card.");
    }

    const context = await loadDealContext(tx, character.id, offer.slotIndex, now);
    const result = rerollCard({
      rerollsLeft: card.rerollsLeft,
      shownGroups: new Set(offer.cards.map((c) => c.activity.activityGroup)),
      excludedGroups: context.excluded,
      eligible: context.eligible,
      fallbacks: context.fallbacks,
      mentorLines: context.mentorLines,
      rng,
    });
    if (!result.ok) {
      if (result.reason === "NO_REROLLS_LEFT") {
        refuse(409, "NO_REROLLS_LEFT", "That card has already been rerolled. Pick it, or try another card.");
      }
      refuse(409, "NO_NEW_CARD", "There's no other quest to deal right now. Pick one of these cards.");
    }

    await tx.questCard.update({ where: { id: card.id }, data: { active: false } });
    await tx.questCard.create({
      data: {
        offerId: offer.id,
        position: card.position,
        activityId: context.activityIdByCode.get(result.card.activityCode)!,
        targetAmount: result.card.targetAmount,
        xpReward: result.card.xpReward,
        mentorLineId: result.card.mentorLineId,
        rerollsLeft: result.rerollsLeft,
        dealtAt: now,
      },
    });
  });
}
