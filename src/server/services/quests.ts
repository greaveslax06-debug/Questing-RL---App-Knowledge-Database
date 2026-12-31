import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { ATTRIBUTE_INFO, STANDARD_QUESTS } from "@/server/game/config";
import { characterProgress } from "@/server/game/levels";
import {
  allOnActiveQuests,
  cardAtPosition,
  changeCard,
  changedMentorLine,
  dealFreshCards,
  emptyQuestSlots,
  freshQuestsDue,
  pickBlock,
  rerollCard,
  skillHasQuests,
  type CardSource,
  type ChangeRefusal,
  type Rng,
} from "@/server/game/quests";
import { changeEliteCard, eliteEndsOn, skillHasEliteQuests } from "@/server/game/elite";
import type { QuestSlot } from "@/server/game/settle";
import { canModifyQuests, eliteQuestSlots, standardQuestSlots } from "@/server/game/slots";
import { getCharacterSheet, rerollsLeft, type ServiceError } from "@/server/services/character";
import type { GameDate } from "@/server/game/gameDay";
import { visibleTo } from "@/server/services/catalog";
import { dayState, gameDateFromDb, gameDateToDb, pastDays } from "@/server/services/day";
import {
  OBJECTIVE_ORDER,
  activeQuestVersions,
  cardIsRetired,
  cardNow,
  dealMissingOffers,
  dealSourceOffer,
  loadDealContext,
  modifiedGroupsOn,
  mentorLineNow,
  offerSource,
  openCardVersions,
  openEliteSlots,
  openSlotKey,
  saveCard,
  slotCandidates,
  sourceOfferKey,
  toQuestActivity,
} from "@/server/services/offers";
import { staleQuestIds } from "@/server/services/questProgress";
import { objectiveColumns, pickedObjective, rollQuestUpgrade, waitingUpgrade } from "@/server/services/upgrades";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { PICK_BLOCK_LINES, type CreateQuestInput } from "@/lib/quests";
import type { CharacterResponse, GameEvent } from "@/lib/types";

// Picking, rerolling, changing, creating and refreshing quest cards, answering an upgrade, and
// dropping, keeping and swapping quests (docs/QUEST_SYSTEM.md, Choosing a Quest, Running a Quest and Server Rules).
// The client sends only choices: a card, what to change it to, an attribute or a skill, a yes or
// no, or a quest to drop. The server decides the cards, rerolls left, rarity and rewards. Each action
// locks the character row so two requests at once can't both use the same reroll or both fill
// the slot.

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

type LockedCharacter = Awaited<ReturnType<typeof lockCharacter>>;

const levelOf = (character: LockedCharacter) => characterProgress(character.totalXp, character.levelReached).level;

const CARD_ACTIVITY = { include: { skill: { select: { name: true } } } } as const;

/** The character's open offer with its cards on show, or "not found". */
async function openOffer(tx: Tx, character: LockedCharacter, offerId: string) {
  const offer = await tx.questOffer.findFirst({
    where: { id: offerId, characterId: character.id, status: "OPEN" },
    include: {
      cards: {
        where: { active: true },
        include: { activity: CARD_ACTIVITY, changedActivity: CARD_ACTIVITY, mentorLine: true, changedMentorLine: true },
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
 * Picks a card: it becomes the slot's active quest and the slot's other cards are discarded,
 * those from an attribute or a skill included. Only what's done after this moment counts toward
 * it, and nothing for an earlier game date. An Elite quest's 7 days are set now.
 *
 * From Level 10 the pick can roll an upgrade. Then the quest holds its slot but hasn't started:
 * the player's answer starts it (answerUpgrade).
 */
export function pickCard(userId: string, offerId: string, position: number, now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const offer = await openOffer(tx, character, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();
    const quest = cardNow(card);
    const mentor = mentorLineNow(card);
    const today = dayState(character, now).gameDate;
    // Retired since it was dealt, so it can't be logged. The next sheet load replaces it.
    if (cardIsRetired(offer.kind, quest.activity)) {
      refuse(409, "CARD_RETIRED", "That quest has left the realm. Refresh the page for a new card.");
    }
    const { exerciseLimitation } = await tx.character.findUniqueOrThrow({
      where: { id: character.id },
      select: { exerciseLimitation: true },
    });
    const activity = toQuestActivity(quest.activity);
    const block = pickBlock({
      activity,
      modified: quest.modified,
      modifiedToday: await modifiedGroupsOn(tx, character.id, today),
      activeQuests: await activeQuestVersions(tx, character.id, true),
      exerciseLimitation,
    });
    if (block) refuse(409, block, PICK_BLOCK_LINES[block]);

    // Changing a card into an activity that waits to be chosen, and picking it, chooses it.
    if (quest.modified && quest.activity.randomPool === "CHOSEN") {
      const chosen = { characterId: character.id, activityGroup: quest.activity.activityGroup };
      await tx.chosenActivity.createMany({ data: [{ ...chosen, chosenAt: now }], skipDuplicates: true });
    }
    await tx.questOffer.update({
      where: { id: offer.id },
      data: { status: "PICKED", openSlotKey: null, closedAt: now },
    });
    await tx.questOffer.updateMany({
      where: { characterId: character.id, kind: offer.kind, slotIndex: offer.slotIndex, status: "OPEN" },
      data: { status: "CLOSED", openSlotKey: null, closedAt: now },
    });
    const asked = { activity, targetAmount: quest.targetAmount };
    const upgrade = await rollQuestUpgrade(tx, {
      characterId: character.id,
      level: levelOf(character),
      slot: offer,
      asked,
      modified: quest.modified,
      exerciseLimitation,
      now,
      rng,
    });
    await tx.quest.create({
      data: {
        characterId: character.id,
        slotIndex: offer.slotIndex,
        kind: offer.kind,
        cardId: card.id,
        status: "ACTIVE",
        activeSlotKey: openSlotKey(character.id, offer),
        xpReward: quest.xpReward,
        flavorText: mentor.line,
        speaker: mentor.speaker,
        ...startedAt(offer.kind, now, today),
        // The 7 days start with the answer.
        ...(upgrade && { ...upgrade, endsOn: null }),
        objectives: {
          create: { activityId: quest.activity.id, ...objectiveColumns(pickedObjective(offer.kind, asked), 0) },
        },
      },
    });
  });
}

/** When a quest starts, and for an Elite one the last day it runs through. */
function startedAt(kind: QuestSlot["kind"], now: Date, today: GameDate) {
  return {
    pickedAt: now,
    pickedOn: gameDateToDb(today),
    endsOn: kind === "ELITE" ? gameDateToDb(eliteEndsOn(today)) : null,
  };
}

/**
 * Answers the upgrade a pick rolled, which starts the quest: with the upgrade, or as it was
 * picked. Each offer is answered once (EX-XP-021). What the upgrade asks for and its rarity come
 * from the server, checked again for sealed versions and the slot's cap (EX-XP-010).
 */
export function answerUpgrade(userId: string, questId: string, answer: "ACCEPT" | "KEEP", now: Date) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const quest = await tx.quest.findFirst({
      where: { id: questId, characterId: character.id, status: "ACTIVE" },
      include: {
        objectives: { orderBy: OBJECTIVE_ORDER, include: { activity: CARD_ACTIVITY } },
        character: { select: { exerciseLimitation: true } },
      },
    });
    if (!quest) refuse(404, "QUEST_NOT_FOUND", "That quest isn't in your quest log any more.");
    if (quest.upgradeOffer === null) {
      refuse(409, "NO_QUESTION_WAITING", "That quest has already begun. It carries on as it is.");
    }
    const upgrade =
      answer === "ACCEPT"
        ? await waitingUpgrade(tx, {
            characterId: character.id,
            exerciseLimitation: quest.character.exerciseLimitation,
            quest,
          })
        : null;
    if (upgrade) {
      const [own, ...related] = upgrade.objectives.map(({ activityId, position, targetAmount, sessions }) => ({
        activityId,
        position,
        targetAmount,
        sessions,
      }));
      await tx.questObjective.update({ where: { id: quest.objectives[0].id }, data: own });
      await tx.questObjective.createMany({ data: related.map((o) => ({ questId: quest.id, ...o })) });
    }
    await tx.quest.update({
      where: { id: quest.id },
      data: {
        rarity: upgrade?.rarity ?? "COMMON",
        upgradeOffer: null,
        upgradeRelated: [],
        ...startedAt(quest.kind, now, dayState(character, now).gameDate),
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
    const offer = await openOffer(tx, character, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();

    const context = await loadDealContext(tx, { characterId: character.id, level: levelOf(character), now, rng });
    const slot = { characterId: character.id, kind: offer.kind, slotIndex: offer.slotIndex };
    const saved = await tx.slotRerolls.findUnique({ where: { characterId_kind_slotIndex: slot } });
    const left = rerollsLeft(saved ? [saved] : [], offer.slotIndex, context.today);
    const result = rerollCard({
      ...(await slotCandidates(tx, context, offer, offerSource(offer))),
      rerollsLeft: left,
      shownGroups: new Set(offer.cards.map((c) => cardNow(c).activity.activityGroup)),
      mentorLines: context.mentorLines,
      rng,
    });
    if (!result.ok) {
      if (result.reason === "NO_REROLLS_LEFT") {
        refuse(409, "NO_REROLLS_LEFT", "No rerolls left today.");
      }
      refuse(409, "NO_NEW_CARD", "No other cards right now. Your reroll is safe.");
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

const CHANGE_REFUSALS: Record<ChangeRefusal, string> = {
  LEVEL_TOO_LOW: "You'll learn to modify quests at Level 2. Keep going, adventurer.",
  ACTIVITY_NOT_ALLOWED: "That activity can't become a quest. Choose another.",
  ACTIVITY_IN_USE: "You already have that one. Choose another.",
  ALREADY_MODIFIED_TODAY: PICK_BLOCK_LINES.ALREADY_MODIFIED_TODAY,
  TARGET_TOO_LOW: "That's below the smallest target for this quest. Raise it a little.",
  TARGET_TOO_HIGH: "That's more than one log of this activity can hold. Lower the target a little.",
  TARGET_FIXED: "An Elite quest's target is set. You can change its activity.",
};

function changeRefusal(reason: ChangeRefusal, kind: QuestSlot["kind"]): string {
  if (kind === "ELITE" && reason === "ACTIVITY_NOT_ALLOWED") return "That activity can't become an Elite quest. Choose another.";
  return CHANGE_REFUSALS[reason];
}

/**
 * Changes a card's activity or target, as often as the player likes until it's picked. The target
 * picks the version, unless an activity's versions are different actions.
 * On an Elite card only the activity changes.
 * The original quest and XP stay beside the change. The server works out the XP by comparing
 * the card with the one it dealt (EX-XP-012, EX-XP-017), and no reroll is used. A card moved to
 * another category speaks with that category's mentor.
 */
export function changeOfferCard(
  userId: string,
  offerId: string,
  position: number,
  change: { activityCode: string; targetAmount?: number },
  now: Date,
  rng: Rng,
) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const today = dayState(character, now).gameDate;
    const offer = await openOffer(tx, character, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();
    const [asked, activeQuests, otherCards, modifiedToday] = await Promise.all([
      tx.activity.findFirst({
        where: { code: change.activityCode, ...visibleTo(character.id) },
        select: { activityGroup: true },
      }),
      activeQuestVersions(tx, character.id),
      openCardVersions(tx, character.id, card.id),
      modifiedGroupsOn(tx, character.id, today),
    ]);
    const versions = asked ? await tx.activity.findMany({ where: asked, ...CARD_ACTIVITY }) : [];
    const result = (offer.kind === "ELITE" ? changeEliteCard : changeCard)({
      dealt: { activityCode: card.activity.code, targetAmount: card.targetAmount, xpReward: card.xpReward },
      change,
      catalog: versions.map(toQuestActivity),
      level: levelOf(character),
      activeQuests,
      otherCards: [...otherCards.standard, ...otherCards.elite],
      modifiedToday,
    });
    if (!result.ok) refuse(409, result.reason, changeRefusal(result.reason, offer.kind));
    if (!result.modified) {
      await tx.questCard.update({ where: { id: card.id }, data: AS_DEALT });
      return;
    }
    const { id: changedActivityId, category } = versions.find((a) => a.code === result.quest.activityCode)!;
    await tx.questCard.update({
      where: { id: card.id },
      data: {
        changedActivityId,
        changedTargetAmount: result.quest.targetAmount,
        changedXpReward: result.xpReward,
        changedMentorLineId: changedMentorLine({
          dealtCategory: card.activity.category,
          category,
          current: card.changedMentorLine,
          mentorLines: await tx.mentorLine.findMany({ where: { category }, orderBy: { id: "asc" } }),
          rng,
        }),
      },
    });
  });
}

export const AS_DEALT = {
  changedActivityId: null,
  changedTargetAmount: null,
  changedXpReward: null,
  changedMentorLineId: null,
} as const;

/** Reset card: brings back the quest, XP and mentor line the card was dealt with. */
export function resetOfferCard(userId: string, offerId: string, position: number, now: Date) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const offer = await openOffer(tx, character, offerId);
    const card = cardAtPosition(offer.cards, position) ?? noCard();
    await tx.questCard.update({ where: { id: card.id }, data: AS_DEALT });
  });
}

/**
 * Create a quest for an attribute, a skill or the player's own activity, from Level 2: deals cards from
 * its activities, or the one card, for the first open slot of the kind the player chose. Asking again, on any later day too, brings
 * back the cards already there, changes included, so it can't be used to draw new ones; if an
 * earlier slot has opened since, they move there.
 */
export function createQuestCards(userId: string, input: CreateQuestInput, now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const level = levelOf(character);
    if (!canModifyQuests(level)) {
      refuse(409, "LEVEL_TOO_LOW", "You'll learn to create quests at Level 2. Keep going, adventurer.");
    }
    const source: Exclude<CardSource, { kind: "RANDOM" }> =
      "skillId" in input
        ? { kind: "SKILL", skillId: input.skillId }
        : "ownActivityId" in input
          ? { kind: "OWN", ownActivityId: input.ownActivityId }
          : { kind: "ATTRIBUTE", attribute: input.attribute };
    const { kind } = input;
    // Scoped to the player: someone else's is "not found".
    const own =
      source.kind === "OWN"
        ? await tx.ownActivity.findFirst({
            where: { id: source.ownActivityId, characterId: character.id, deletedAt: null },
            select: { name: true },
          })
        : null;
    if (source.kind === "OWN" && !own) refuse(404, "ACTIVITY_NOT_FOUND", "That activity isn't in your list any more.");
    const context = await loadDealContext(tx, { characterId: character.id, level, now, rng });
    const skillHas = kind === "ELITE" ? skillHasEliteQuests : skillHasQuests;
    if (source.kind === "SKILL" && !skillHas(context.catalog, source.skillId)) {
      refuse(404, "NO_QUESTS_FOR_SKILL", `There are no ${kind === "ELITE" ? "Elite " : ""}quests for that skill yet. Every log still trains it.`);
    }

    const active = await tx.quest.findMany({
      where: { characterId: character.id, kind, status: "ACTIVE" },
      select: { slotIndex: true },
    });
    const occupied = new Set(active.map((q) => q.slotIndex));
    const openSlots =
      kind === "ELITE"
        ? await openEliteSlots(tx, { characterId: character.id, level, now, occupied })
        : emptyQuestSlots(standardQuestSlots(level), occupied);
    const slotIndex = openSlots.at(0);
    if (slotIndex === undefined) refuse(409, "QUEST_LOG_FULL", noOpenSlotLine(kind, level));

    const existing = await tx.questOffer.findUnique({
      where: { openSlotKey: sourceOfferKey(character.id, kind, source) },
      select: { id: true, slotIndex: true },
    });
    if (existing) {
      if (existing.slotIndex !== slotIndex) {
        await tx.questOffer.update({ where: { id: existing.id }, data: { slotIndex } });
      }
      return;
    }

    const [candidates, activeQuests] = await Promise.all([
      slotCandidates(tx, context, { kind, slotIndex }, source),
      activeQuestVersions(tx, character.id),
    ]);
    const name =
      own?.name ??
      (source.kind === "SKILL"
        ? context.catalog.find((a) => a.skillId === source.skillId)!.skillName
        : source.kind === "ATTRIBUTE"
          ? ATTRIBUTE_INFO[source.attribute].name
          : "");
    // A copy of a nap can't be a quest, as naps never are.
    if (own && candidates.eligible.length === 0) {
      refuse(409, "NO_QUESTS_FOR_ACTIVITY", `${name} can't be a quest. Every log still counts.`);
    }
    if (allOnActiveQuests(candidates.eligible, activeQuests)) {
      refuse(409, "ALREADY_ON_QUEST", `You already have a ${name} quest. Finish or drop it first.`);
    }
    if (!(await dealSourceOffer(tx, context, { kind, slotIndex }, source, candidates))) {
      const quests = kind === "ELITE" ? "Elite quest" : "quest";
      refuse(409, "NO_NEW_CARD", `Every ${quests} for ${name} is already on your cards.`);
    }
  });
}

/** Why no slot can take a new quest. An Elite one can also be resting after a finished quest. */
function noOpenSlotLine(kind: QuestSlot["kind"], level: number): string {
  if (kind === "STANDARD") {
    const slots = eliteQuestSlots(level) > 0 ? "Every Standard quest slot" : "Every quest slot";
    return `${slots} holds a quest. Finish or drop one, and its slot opens again.`;
  }
  return eliteQuestSlots(level) === 0
    ? "Elite quests await you at a higher level. Keep going, adventurer."
    : "No Elite slot is open right now.";
}

/** The character's active quest, or "not found". */
async function activeQuest(tx: Tx, character: LockedCharacter, questId: string) {
  const quest = await tx.quest.findFirst({
    where: { id: questId, characterId: character.id, status: "ACTIVE" },
    select: {
      id: true,
      kind: true,
      slotIndex: true,
      rarity: true,
      upgradeOffer: true,
      pickedOn: true,
      lastProgressOn: true,
      lastKeptOn: true,
    },
  });
  if (!quest) refuse(404, "QUEST_NOT_FOUND", "That quest isn't in your quest log any more.");
  if (quest.upgradeOffer !== null) {
    refuse(409, "UPGRADE_WAITING", "This quest is waiting for your answer. Choose how it begins first.");
  }
  return quest;
}

/**
 * Ends an active quest without completing it, and deals its slot fresh Random cards. Only active
 * quests count logs, so its progress is lost. The quest and its progress rows stay for history,
 * and its rarity caps the slot's next upgrades until a quest there is completed (EX-XP-009).
 */
export async function endQuest(
  tx: Tx,
  character: LockedCharacter,
  quest: QuestSlot & { id: string },
  status: "DROPPED" | "SWAPPED",
  now: Date,
  rng: Rng,
) {
  await tx.quest.update({ where: { id: quest.id }, data: { status, activeSlotKey: null, droppedAt: now, capsSlot: true } });
  await dealMissingOffers(tx, {
    characterId: character.id,
    level: levelOf(character),
    alsoSlots: quest.kind === "STANDARD" ? [quest.slotIndex] : [],
    now,
    rng,
  });
}

/** Drops an active quest, at any time. */
export function dropQuest(userId: string, questId: string, now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    await endQuest(tx, character, await activeQuest(tx, character, questId), "DROPPED", now, rng);
  });
}

/**
 * Answers "Still on your path?" on a stale quest. Keep starts its days again; Swap works like a
 * drop. Refused when the question isn't waiting, so an old screen can't swap a quest that has
 * moved since, and while the app asks about yesterday, which could still move it.
 */
export function answerStaleQuest(userId: string, questId: string, answer: "KEEP" | "SWAP", now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const quest = await activeQuest(tx, character, questId);
    const today = dayState(character, now).gameDate;
    if ((await pastDays(tx, character.id, now)).askAbout !== null) {
      refuse(409, "NO_QUESTION_WAITING", "Yesterday's page comes first. Settle it, then choose this quest's path.");
    }
    if (!(await staleQuestIds(tx, character.id, today, [quest])).has(quest.id)) {
      refuse(409, "NO_QUESTION_WAITING", "That quest is already settled. It carries on as it is.");
    }
    if (answer === "SWAP") return endQuest(tx, character, quest, "SWAPPED", now, rng);
    await tx.quest.update({ where: { id: quest.id }, data: { lastKeptOn: gameDateToDb(today) } });
  });
}

/**
 * A walkthrough is finished, so it doesn't show again: the one on modifying and creating quests, or
 * the introduction to Elite quests.
 */
export function finishQuestGuide(userId: string, guide: "MODIFY" | "ELITE", now: Date) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const { id } = character;
    if (guide === "MODIFY") {
      await tx.character.updateMany({ where: { id, questGuideSeenAt: null }, data: { questGuideSeenAt: now } });
      return;
    }
    // Before Elite quests open there's nothing to finish, so it still shows when they do.
    if (eliteQuestSlots(levelOf(character)) === 0) return;
    await tx.character.updateMany({ where: { id, eliteGuideSeenAt: null }, data: { eliteGuideSeenAt: now } });
  });
}

/**
 * Answers "Want fresh quests for today?". Yes replaces every open card from an earlier day,
 * in every slot, with ones that weren't on show; cards dealt today and active quests stay. Cards
 * from an attribute or a skill are replaced from the same attribute or skill. Either answer
 * settles the question for the game day, so it can't redraw cards twice (EX-XP-006).
 */
export function answerFreshQuests(userId: string, answer: "YES" | "NO", now: Date, rng: Rng) {
  return runQuestAction(userId, now, async (tx) => {
    const character = await lockCharacter(tx, userId);
    const today = dayState(character, now).gameDate;
    const [{ freshQuestsAnsweredOn }, offers] = await Promise.all([
      tx.character.findUniqueOrThrow({ where: { id: character.id }, select: { freshQuestsAnsweredOn: true } }),
      tx.questOffer.findMany({
        where: { characterId: character.id, status: "OPEN" },
        orderBy: [{ kind: "asc" }, { slotIndex: "asc" }, { createdAt: "asc" }],
        include: {
          cards: {
            where: { active: true },
            include: {
              activity: { select: { code: true, activityGroup: true } },
              changedActivity: { select: { code: true, activityGroup: true } },
            },
          },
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

    const context = await loadDealContext(tx, { characterId: character.id, level: levelOf(character), now, rng });
    // Every card on show before the answer, so one slot's old card isn't another's fresh one.
    const shown = cards.flatMap((c) => [c.activity, cardNow(c).activity]);
    for (const offer of offers) {
      const fresh = dealFreshCards({
        ...(await slotCandidates(tx, context, offer, offerSource(offer))),
        shown,
        today,
        cards: offer.cards.map((c) => ({ position: c.position, dealtOn: gameDateFromDb(c.dealtOn) })),
        mentorLines: context.mentorLines,
        rng,
        offerSize: context.offerSize,
      });
      for (const { position, card } of fresh) await saveCard(tx, context, { offerId: offer.id, position, card });
      if (fresh.length > 0) {
        await tx.questOffer.update({ where: { id: offer.id }, data: { gameDate: gameDateToDb(today) } });
      }
    }
  });
}
