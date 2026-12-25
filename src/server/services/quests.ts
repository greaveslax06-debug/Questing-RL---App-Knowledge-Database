import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { STANDARD_QUESTS } from "@/server/game/config";
import {
  cardAtPosition,
  dealFreshCards,
  freshQuestsDue,
  pickBlock,
  rerollCard,
  type PickBlock,
  type Rng,
} from "@/server/game/quests";
import { getCharacterSheet, rerollsLeft, type ServiceError } from "@/server/services/character";
import { dayState, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import {
  activeQuestVersions,
  loadDealContext,
  offerSource,
  openSlotKey,
  saveCard,
  slotCandidates,
  toQuestActivity,
} from "@/server/services/offers";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import type { CharacterResponse, GameEvent } from "@/lib/types";

// Picking, rerolling and refreshing quest cards (docs/QUEST_SYSTEM.md, Choosing a Quest and
// Server Rules). The client sends only the offer and a card position, or a yes or no; the
// server decides the cards, rerolls left and rewards. Each action locks the character row so
// two requests at once can't both use the same reroll or both fill the slot.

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
        include: { activity: { include: { skill: { select: { name: true } } } }, mentorLine: true },
      },
    },
  });
  if (!offer) refuse(404, "OFFER_NOT_FOUND", "That quest offer isn't open any more.");
  return offer;
}

function noCard(): never {
  refuse(404, "CARD_NOT_FOUND", "There's no card in that position.");
}

const PICK_REFUSALS: Record<PickBlock, string> = {
  ACTIVITY_IN_USE: "You're already on a quest for this activity. Finish that one first, then this card can be yours.",
  SEALED:
    "Your body comes first, adventurer. This heavy trial stays sealed for now. Reroll it, change it to something lighter, or update your answer in Settings.",
  ALREADY_MODIFIED_TODAY: "You've already shaped a quest from this activity today. Choose another, or come back tomorrow.",
};

/**
 * Picks a card: it becomes the slot's active quest and the other cards are discarded.
 * Only logs made after this moment count toward it, and none for an earlier game date.
 */
export function pickCard(userId: string, offerId: string, position: number, now: Date) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const offer = await openOffer(tx, character.id, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();
    // Retired since it was dealt, so it can't be logged. The next sheet load replaces it.
    if (!card.activity.active) {
      refuse(409, "CARD_RETIRED", "That quest has left the realm. Refresh the page for a new card.");
    }
    const { exerciseLimitation } = await tx.character.findUniqueOrThrow({
      where: { id: character.id },
      select: { exerciseLimitation: true },
    });
    const block = pickBlock({
      activity: toQuestActivity(card.activity),
      // Cards can't be modified until Q5.
      modified: false,
      modifiedToday: new Set(),
      activeQuests: await activeQuestVersions(tx, character.id),
      exerciseLimitation,
    });
    if (block) refuse(409, block, PICK_REFUSALS[block]);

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
 * Rerolls one card, using one of the slot's rerolls for today. The new card comes from the
 * same place as the offer's others and can't repeat the activity it replaces or any card on
 * show. Its XP is rolled again. With nothing new to deal, no reroll is used.
 */
export function rerollOfferCard(userId: string, offerId: string, position: number, now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const offer = await openOffer(tx, character.id, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();

    const context = await loadDealContext(tx, { characterId: character.id, now, rng });
    const slot = { characterId: character.id, kind: offer.kind, slotIndex: offer.slotIndex };
    const saved = await tx.slotRerolls.findUnique({ where: { characterId_kind_slotIndex: slot } });
    const left = rerollsLeft(saved ? [saved] : [], offer.slotIndex, context.today);
    const result = rerollCard({
      ...(await slotCandidates(tx, context, offer.slotIndex, offerSource(offer))),
      rerollsLeft: left,
      shownGroups: new Set(offer.cards.map((c) => c.activity.activityGroup)),
      mentorLines: context.mentorLines,
      rng,
    });
    if (!result.ok) {
      if (result.reason === "NO_REROLLS_LEFT") {
        refuse(409, "NO_REROLLS_LEFT", "This slot's rerolls are used up for today. Pick a card, or come back tomorrow for more.");
      }
      refuse(409, "NO_NEW_CARD", "There's no other quest to deal right now, so your reroll is safe. Pick one of these cards.");
    }

    await saveCard(tx, context, { offerId: offer.id, position: card.position, card: result.card });
    const used = {
      gameDate: gameDateToDb(context.today),
      used: STANDARD_QUESTS.rerollsPerSlotPerDay - result.rerollsLeft,
    };
    await tx.slotRerolls.upsert({
      where: { characterId_kind_slotIndex: slot },
      create: { ...slot, ...used },
      update: used,
    });
  });
}

/**
 * Answers "Want fresh quests for today?". Yes replaces every open card from an earlier day,
 * in every slot, with activities that weren't on show; cards dealt today and active quests
 * stay. Either answer settles the question for the game day, so it can't redraw cards twice
 * (EX-XP-006).
 */
export function answerFreshQuests(userId: string, answer: "YES" | "NO", now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const today = dayState(character, now).gameDate;
    const [{ freshQuestsAnsweredOn }, offers] = await Promise.all([
      tx.character.findUniqueOrThrow({ where: { id: character.id }, select: { freshQuestsAnsweredOn: true } }),
      tx.questOffer.findMany({
        where: { characterId: character.id, kind: "STANDARD", status: "OPEN" },
        orderBy: { slotIndex: "asc" },
        include: {
          cards: { where: { active: true }, include: { activity: { select: { activityGroup: true } } } },
        },
      }),
    ]);
    const cards = offers.flatMap((o) => o.cards);
    const due = freshQuestsDue({
      today,
      answeredOn: freshQuestsAnsweredOn && gameDateFromDb(freshQuestsAnsweredOn),
      cardsDealtOn: cards.map((c) => gameDateFromDb(c.dealtOn)),
    });
    if (!due) refuse(409, "NO_QUESTION_WAITING", "Your quest cards are already settled for today.");

    await tx.character.update({ where: { id: character.id }, data: { freshQuestsAnsweredOn: gameDateToDb(today) } });
    if (answer === "NO") return;

    const context = await loadDealContext(tx, { characterId: character.id, now, rng });
    // Every card on show before the answer, so one slot's old card isn't another's fresh one.
    const shown = cards.map((c) => c.activity.activityGroup);
    for (const offer of offers) {
      const candidates = await slotCandidates(tx, context, offer.slotIndex, offerSource(offer));
      const fresh = dealFreshCards({
        ...candidates,
        excludedGroups: new Set([...candidates.excludedGroups, ...shown]),
        today,
        cards: offer.cards.map((c) => ({ position: c.position, dealtOn: gameDateFromDb(c.dealtOn) })),
        mentorLines: context.mentorLines,
        rng,
      });
      for (const { position, card } of fresh) await saveCard(tx, context, { offerId: offer.id, position, card });
      if (fresh.length > 0) {
        await tx.questOffer.update({ where: { id: offer.id }, data: { gameDate: gameDateToDb(today) } });
      }
    }
  });
}
