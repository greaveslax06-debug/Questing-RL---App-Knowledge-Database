import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/server/db";
import { avatarLook } from "@/server/game/avatars";
import { characterSummary, fillSkillSlot, starterSkillSlots } from "@/server/game/character";
import { skillProgress } from "@/server/game/levels";
import {
  amountStillNeeded,
  emptyQuestSlots,
  freshQuestsDue,
  pickBlock,
  skillHasQuests,
  questXp,
  slotRerollsLeft,
  visibleQuestSlots,
  type Rng,
} from "@/server/game/quests";
import { poolOf } from "@/server/game/attributes";
import { ATTRIBUTE_INFO, CHARACTER_LEVELS, ELITE_QUESTS, SKILL_SWAPS, STANDARD_QUESTS, type LoadPool } from "@/server/game/config";
import { eliteDaysLeft, isEliteTimeUp, questKindsToCreate, skillHasEliteQuests, type EliteObjectiveProgress } from "@/server/game/elite";
import { calendarDateIn, type GameDate } from "@/server/game/gameDay";
import { NO_ANSWERS, changeIntake } from "@/server/game/intake";
import { nextSwapOn } from "@/server/game/skillSwaps";
import { canModifyQuests, eliteQuestSlots, hasSkillUpkeep, hasStatusEffects, nextLevelUnlock, openCodexEntries } from "@/server/game/slots";
import { CATALOG_ONLY } from "@/server/services/catalog";
import { DAY_CLOCK_SELECT, dayClock, dayState, gameDateFromDb, gameDateToDb, isDayEnded, pastDayId, pastDays } from "@/server/services/day";
import {
  OBJECTIVE_ORDER,
  activeQuestVersions,
  cardIsRetired,
  cardNow,
  mentorLineNow,
  dealMissingOffers,
  dealRandomOffer,
  eliteSessions,
  eliteSlotWaits,
  loadDealContext,
  modifiedGroupsOn,
  offerSource,
  replaceRetiredCards,
  toQuestActivity,
} from "@/server/services/offers";
import {
  INTAKE_INCLUDE,
  intakeColumns,
  intakeProblem,
  intakeView,
  interestRows,
  trainingColumns,
} from "@/server/services/intake";
import { interestNames, suggestedSkills } from "@/server/services/skills";
import { backfillMastery, revealMastery } from "@/server/services/mastery";
import { eliteQuestStates, expireEliteQuests, questXpPaid, staleQuestIds } from "@/server/services/questProgress";
import { waitingUpgrade } from "@/server/services/upgrades";
import { loadLogin } from "@/server/services/dailyLogin";
import { judgeStreaks, mainStreakView, namedStreakViews } from "@/server/services/streaks";
import { sleepCheckInView } from "@/server/services/sleep";
import { loadAchievementsView } from "@/server/services/achievements";
import { loadEffectsView } from "@/server/services/effects";
import { loadFocus } from "@/server/services/focus";
import { settleCodex } from "@/server/services/codex";
import { loadMastery, startUpkeep, upkeepMoment, upkeepView } from "@/server/services/upkeep";
import { settleTitleAndRecap, titleAndRecapsView } from "@/server/services/titles";
import { backfillAttributes, fullPoolsToday, loadAttributesView } from "@/server/services/attributes";
import type { CreateCharacterInput } from "@/lib/character";
import type { ExerciseLimitation } from "@/lib/intake";
import { artOf } from "@/lib/activityArt";
import { skillArt } from "@/server/game/ownActivities";
import { shownActivity } from "@/lib/format";
import type {
  ActiveEliteQuestView,
  ActiveQuestView,
  CharacterSheet,
  CompletedQuestView,
  CreatedOfferView,
  EffortPool,
  EliteSlotView,
  GameEvent,
  QuestAskView,
  QuestCardView,
  QuestOfferView,
  QuestSlotView,
  SkillSlotView,
  UpgradeOfferView,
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
 * Creates the character, its intake answers, its starter skills and the first quest offer,
 * all in one transaction. The client sends only choices; XP, levels and cards come from here.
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

      const catalog = await tx.skill.findMany({
        where: { id: { in: input.starterSkillIds } },
        select: { id: true },
      });
      const slots = starterSkillSlots(input.starterSkillIds, catalog);
      if (!slots.ok) {
        return {
          ok: false as const,
          status: 400,
          code: "INVALID_STARTER_SKILLS",
          message: "Choose 1 to 5 different starter skills from the list.",
        };
      }

      const today = calendarDateIn(now, input.timeZone);
      const intake = changeIntake({
        current: NO_ANSWERS,
        change: input.intake,
        today,
        catalog: await interestNames(tx),
      });
      if (!intake.ok) return intakeProblem(intake.reason);

      const firstGameDate = gameDateToDb(today);
      const character = await tx.character.create({
        data: {
          userId,
          name: input.name,
          avatar: input.avatar,
          timeZone: input.timeZone,
          bedtime: input.bedtime,
          wakeTime: input.wakeTime,
          // Their first game date. No earlier date is ever theirs.
          floorDate: firstGameDate,
          firstGameDate,
          ...intakeColumns(intake.answers),
          interests: { create: interestRows(intake.answers, now) },
          trainingAnswers: { create: { fromGameDate: firstGameDate, ...trainingColumns(intake.answers) } },
          skillSlots: {
            create: slots.slots.map((s) => ({ slotIndex: s.slotIndex, skillId: s.skillId, assignedAt: now })),
          },
          // Level 0 until each skill's first log (firstLoggedAt stays null).
          skills: { create: slots.slots.map((s) => ({ skillId: s.skillId, firstSlottedAt: now })) },
          skillStays: { create: slots.slots.map((s) => ({ skillId: s.skillId, fromDate: firstGameDate })) },
        },
        select: { id: true },
      });

      const dealt = await dealRandomOffer(tx, await loadDealContext(tx, { characterId: character.id, level: 1, now, rng }), {
        kind: "STANDARD",
        slotIndex: 0,
      });
      if (!dealt) throw new Error("The catalog has no Standard quest to deal: run the seed");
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
    events: [{ type: "NEW_OFFER", kind: "STANDARD", slotIndex: offer.slotIndex, offerId: offer.id }],
  };
}

/**
 * Puts a skill in one of the character's empty, unlocked skill slots: a starter slot
 * left empty at creation, or one unlocked by leveling up. Any mastery the skill earned before
 * shows in one moment.
 */
export async function fillEmptySkillSlot(
  userId: string,
  input: { slotIndex: number; skillId: string },
  now: Date,
  rng: Rng = Math.random, // Only used when a level-up opens a quest slot.
): Promise<{ ok: true; character: CharacterSheet; events: GameEvent[] } | ServiceError> {
  const events: GameEvent[] = [];
  try {
    const result = await prisma.$transaction(async (tx) => {
      // The lock keeps a log made at the same moment out until its skill's mastery is shown.
      await tx.$queryRaw`SELECT id FROM "Character" WHERE "userId" = ${userId} FOR UPDATE`;
      const character = await tx.character.findUnique({
        where: { userId },
        select: {
          id: true,
          totalXp: true,
          levelReached: true,
          ...DAY_CLOCK_SELECT,
          skillSlots: { select: { slotIndex: true, skillId: true } },
        },
      });
      if (!character) return noCharacter();

      const skill = await tx.skill.findUnique({ where: { id: input.skillId }, select: { id: true } });
      if (!skill) {
        return { ok: false as const, status: 404, code: "SKILL_NOT_FOUND", message: "That skill isn't in the catalog." };
      }

      const check = fillSkillSlot({
        level: characterSummary(character.totalXp, character.levelReached).progress.level,
        slotIndex: input.slotIndex,
        skillId: input.skillId,
        filled: character.skillSlots,
      });
      if (!check.ok) return slotError(check.reason);

      await tx.skillSlot.create({
        data: { characterId: character.id, slotIndex: input.slotIndex, skillId: input.skillId, assignedAt: now },
      });
      const revealed = await revealMastery(tx, {
        characterId: character.id,
        skillId: input.skillId,
        gameDate: gameDateToDb(dayState(character, now).gameDate),
        now,
        rng,
      });
      return { ok: true as const, revealed };
    }, TRANSACTION_OPTIONS);
    if (!result.ok) return result;
    events.push(...result.revealed);
  } catch (error) {
    // Two requests for the same slot or skill at once: the unique constraints let one through.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return slotError("SLOT_FILLED");
    }
    throw error;
  }

  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after filling a skill slot");
  return { ok: true, character, events };
}

function noCharacter(): ServiceError {
  return {
    ok: false,
    status: 404,
    code: "NO_CHARACTER",
    message: "Your adventure hasn't begun yet. Create your character first.",
  };
}

function slotError(reason: "SLOT_LOCKED" | "SLOT_FILLED" | "ALREADY_SLOTTED"): ServiceError {
  const messages = {
    SLOT_LOCKED: "That skill slot opens at a higher level.",
    SLOT_FILLED: "That skill slot is already filled.",
    ALREADY_SLOTTED: "You're already training that skill in another slot.",
  } as const;
  return { ok: false, status: 409, code: reason, message: messages[reason] };
}

/**
 * Everything the character sheet shows, or null if the user has no character yet.
 * Loading it is also where a new game day's effects are worked out: the main streak's
 * closed days are judged, quests that have gone stale ask about it, Elite quests that ran out of
 * time end, and an empty quest slot gets its cards: one that yesterday's full load pools left
 * empty, or an Elite one whose wait is over. An open card whose activity was retired is
 * replaced here too. The streak's moments are added to `events` when given, so the request
 * that judged them shows them.
 */
export async function getCharacterSheet(
  userId: string,
  now: Date,
  events?: GameEvent[],
  // Only used when a quest slot needs an offer or a new card.
  rng: Rng = Math.random,
): Promise<CharacterSheet | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    include: {
      ...INTAKE_INCLUDE,
      skillSlots: { include: { skill: true }, orderBy: { slotIndex: "asc" } },
      skills: true,
      slotRerolls: true,
      offers: {
        where: { status: "OPEN" },
        include: {
          cards: {
            where: { active: true },
            orderBy: { position: "asc" },
            include: {
              activity: { include: { skill: true } },
              changedActivity: { include: { skill: true } },
              mentorLine: true,
              changedMentorLine: true,
            },
          },
          sourceSkill: { select: { name: true } },
          sourceOwnActivity: { select: { name: true } },
        },
      },
      quests: {
        where: { status: "ACTIVE" },
        include: {
          objectives: {
            orderBy: OBJECTIVE_ORDER,
            include: {
              activity: { include: { skill: { select: { name: true } } } },
              progress: { select: { amountCounted: true } },
            },
          },
        },
      },
    },
  });
  if (!character) return null;

  const summary = characterSummary(character.totalXp, character.levelReached);

  const { gameDate } = dayState(character, now);
  const randomOffers = character.offers.filter((o) => o.source === "RANDOM");
  const questsOf = (kind: "STANDARD" | "ELITE") => character.quests.filter((q) => q.kind === kind);
  const occupiedSlots = (kind: "STANDARD" | "ELITE") =>
    [...character.quests, ...randomOffers].filter((r) => r.kind === kind).map((r) => r.slotIndex);

  // Once per character from before R5.3. Only where its moment can be shown.
  if (character.attributesBackfilledAt === null && events) {
    events.push(...(await backfillAttributes(character.id, now)));
  }

  const dayChangeEvents = await judgeStreaks(character.id, now, rng);
  events?.push(...dayChangeEvents);
  // Once per character from before Q7, and only where its moment can be shown. It changes the
  // skills loaded above, so load the sheet again.
  if (character.masteryBackfilledAt === null && events) {
    events.push(...(await backfillMastery(character.id, now, rng)));
    return getCharacterSheet(userId, now, events, rng);
  }
  // Achievements unlocked at the day change change XP, level, unlocks and maybe offers:
  // load the sheet again (nothing is left to judge, so this returns straight away).
  if (dayChangeEvents.some((e) => e.type === "ACHIEVEMENT_UNLOCKED" || e.type === "ACHIEVEMENTS_BACKFILLED")) {
    return getCharacterSheet(userId, now, events, rng);
  }
  if (character.offers.some((o) => o.cards.some((c) => cardIsRetired(o.kind, cardNow(c).activity)))) {
    const replaced = await underCharacterLock(character.id, (tx) =>
      replaceRetiredCards(tx, { characterId: character.id, level: summary.progress.level, now, rng }),
    );
    if (replaced > 0) return getCharacterSheet(userId, now, events, rng);
  }
  const eliteSlotCount = eliteQuestSlots(summary.progress.level);
  const eliteWaits = eliteSlotCount > 0 ? await eliteSlotWaits(prisma, character.id, gameDate) : new Map<number, GameDate>();
  const { yesterday, askAbout } = await pastDays(prisma, character.id, now);
  const timeUp = questsOf("ELITE").some(
    (q) => q.endsOn && isEliteTimeUp(gameDateFromDb(q.endsOn), now, dayClock(character), yesterday),
  );
  if (
    timeUp ||
    emptyQuestSlots(summary.standardQuestSlots, occupiedSlots("STANDARD")).length > 0 ||
    emptyQuestSlots(eliteSlotCount, [...occupiedSlots("ELITE"), ...eliteWaits.keys()]).length > 0
  ) {
    const { expired, dealt } = await settleSlots(character.id, now, rng);
    events?.push(...dealt);
    if (expired + dealt.length > 0) return getCharacterSheet(userId, now, events, rng);
  }
  // Last, once nothing else can change the level, and only where their moments can be shown. They
  // wait for the question about yesterday, so what's added there counts.
  if (events) {
    events.push(
      ...(await settleCodex({
        characterId: character.id,
        level: summary.progress.level,
        shownAt: character.codexShownAt,
        askingAboutYesterday: askAbout !== null,
        events,
        now,
      })),
    );
  }
  // The recap opens after every other moment.
  if (events && askAbout === null) events.push(...(await settleTitleAndRecap(character.id, now)));
  const codex = openCodexEntries(summary.progress.level);
  const { title, recaps } = await titleAndRecapsView(character.id);
  const streak = await mainStreakView(character.id, gameDate);

  // What's added to yesterday can be progress, so "Still on your path?" waits for that question.
  const stale =
    askAbout === null ? await staleQuestIds(prisma, character.id, gameDate, character.quests) : new Set<string>();

  // Slots that can take a new quest. An Elite one can also be waiting after a completed quest.
  const openSlots = {
    standard: emptyQuestSlots(summary.standardQuestSlots, questsOf("STANDARD").map((q) => q.slotIndex)).length > 0,
    elite: emptyQuestSlots(eliteSlotCount, [...questsOf("ELITE").map((q) => q.slotIndex), ...eliteWaits.keys()]).length > 0,
  };
  const modifyUnlocked = canModifyQuests(summary.progress.level);
  const createKinds = (has: { standard: boolean; elite: boolean }) =>
    modifyUnlocked ? questKindsToCreate({ has, open: openSlots }) : [];
  const slottedRows = await prisma.activity.findMany({
    where: { active: true, ...CATALOG_ONLY, skillId: { in: character.skillSlots.map((s) => s.skillId) } },
    include: { skill: { select: { name: true } } },
  });
  const slottedActivities = slottedRows.map(toQuestActivity);
  if (hasSkillUpkeep(summary.progress.level) && character.upkeepStartsOn === null) {
    await startUpkeep(prisma, character.id, gameDate);
  }
  const upkeepAt = await upkeepMoment(prisma, character.id, now);
  const mastery = await loadMastery(prisma, character.id, upkeepAt);
  const skillXp = new Map(character.skills.map((s) => [s.skillId, s]));
  const skillSlots: SkillSlotView[] = character.skillSlots.map((slot) => {
    const owned = skillXp.get(slot.skillId);
    const unlocked = owned?.firstLoggedAt != null;
    return {
      slotIndex: slot.slotIndex,
      skillId: slot.skillId,
      name: slot.skill.name,
      category: slot.skill.category,
      art: skillArt(slot.skill, slottedRows.filter((a) => a.skillId === slot.skillId)),
      unlocked,
      createKinds: createKinds({
        standard: skillHasQuests(slottedActivities, slot.skillId),
        elite: skillHasEliteQuests(slottedActivities, slot.skillId),
      }),
      progress: skillProgress(mastery.of(slot.skillId).total, unlocked),
      upkeep: upkeepView(mastery.of(slot.skillId), (total) => skillProgress(total, unlocked).level),
      nextSwapOn: nextSwapOn(slot.lastSwappedOn && gameDateFromDb(slot.lastSwappedOn), gameDate),
    };
  });

  // Slots are never taken away: a slot holding a quest or offer stays even if a
  // correction lowered the level.
  const slotCount = visibleQuestSlots(summary.standardQuestSlots, occupiedSlots("STANDARD"));
  const cardView = character.offers.length > 0 ? await cardViews(character, gameDate, now) : null;
  const viewOffer = (offer: OfferRow): QuestOfferView => ({
    id: offer.id,
    kind: offer.kind,
    days: offer.kind === "ELITE" ? ELITE_QUESTS.timerDays : null,
    modifiedXp: !modifyUnlocked ? null : offer.kind === "ELITE" ? ELITE_QUESTS.flatXp : STANDARD_QUESTS.flatXp,
    rerolls: {
      left: rerollsLeft(
        character.slotRerolls.filter((r) => r.kind === offer.kind),
        offer.slotIndex,
        gameDate,
      ),
      perDay: STANDARD_QUESTS.rerollsPerSlotPerDay,
    },
    cards: offer.cards.map((card) => cardView!(card, offer.kind)),
  });
  const slotOffer = (kind: "STANDARD" | "ELITE", slotIndex: number) => {
    const offer = randomOffers.find((o) => o.kind === kind && o.slotIndex === slotIndex);
    return offer ? viewOffer(offer) : null;
  };
  // A picked quest whose upgrade isn't answered hasn't started. It shows as the question instead.
  const started = (quest: (typeof character.quests)[number] | undefined) => (quest?.upgradeOffer === null ? quest : null);
  const waiting = new Map(
    await Promise.all(
      character.quests
        .filter((q) => q.upgradeOffer !== null)
        .map(async (q) => [q.id, await upgradeOfferView(character, q)] as const),
    ),
  );
  const questSlots: QuestSlotView[] = [];
  for (let slotIndex = 0; slotIndex < slotCount; slotIndex++) {
    const picked = questsOf("STANDARD").find((q) => q.slotIndex === slotIndex);
    const quest = started(picked);
    questSlots.push({
      slotIndex,
      upgrade: (picked && waiting.get(picked.id)) ?? null,
      quest: quest ? questView(quest, stale.has(quest.id)) : null,
      offer: slotOffer("STANDARD", slotIndex),
    });
  }
  const eliteStates = await eliteQuestStates(
    prisma,
    character.id,
    questsOf("ELITE").filter((q) => started(q)),
  );
  const eliteSlots = Array.from(
    { length: visibleQuestSlots(eliteSlotCount, occupiedSlots("ELITE")) },
    (_, slotIndex): EliteSlotView => {
      const picked = questsOf("ELITE").find((q) => q.slotIndex === slotIndex);
      const quest = started(picked);
      return {
        slotIndex,
        upgrade: (picked && waiting.get(picked.id)) ?? null,
        quest: quest ? eliteQuestView(quest, eliteStates.get(quest.id)!, gameDate, yesterday) : null,
        offer: slotOffer("ELITE", slotIndex),
        nextCardsOn: picked ? null : (eliteWaits.get(slotIndex) ?? null),
      };
    },
  );
  const createdOffers = character.offers.flatMap((offer): CreatedOfferView[] => {
    const source = sourceView(offer);
    return source ? [{ ...viewOffer(offer), slotIndex: offer.slotIndex, source }] : [];
  });

  return {
    name: character.name,
    avatar: character.avatar,
    look: avatarLook(summary.progress.level),
    title,
    character: summary.progress,
    gameDate,
    day: { timeZone: character.timeZone, bedtime: character.bedtime, wakeTime: character.wakeTime },
    intake: intakeView(character, gameDate),
    skillSlots: {
      unlocked: summary.skillSlots,
      slots: skillSlots,
      empty: Array.from({ length: summary.skillSlots }, (_, i) => i).filter(
        (i) => !skillSlots.some((s) => s.slotIndex === i),
      ),
      suggested: await suggestedSkills(prisma, character.id, gameDate, new Set(skillSlots.map((s) => s.skillId))),
      swapDays: SKILL_SWAPS.everyDays,
    },
    questSlots,
    eliteSlots,
    focus: await loadFocus(character, { level: summary.progress.level, now, askingAboutYesterday: askAbout !== null }),
    createdOffers,
    modifyQuests: {
      guideDue: modifyUnlocked && character.questGuideSeenAt === null,
      xp: STANDARD_QUESTS.flatXp,
      // Every attribute has quests of both kinds.
      attributeKinds: createKinds({ standard: true, elite: true }),
    },
    eliteGuide:
      eliteSlotCount > 0 && character.eliteGuideSeenAt === null
        ? {
            days: ELITE_QUESTS.timerDays,
            waitDays: ELITE_QUESTS.waitDays,
            xpMin: ELITE_QUESTS.xpMin,
            xpMax: ELITE_QUESTS.xpMax,
          }
        : null,
    codex: codex.length > 0 ? codex : null,
    nextUnlock: nextLevelUnlock(summary.progress.level, CHARACTER_LEVELS.maxLevel),
    freshQuestsDue: freshQuestsDue({
      today: gameDate,
      answeredOn: character.freshQuestsAnsweredOn && gameDateFromDb(character.freshQuestsAnsweredOn),
      cardsDealtOn: character.offers.flatMap((o) => o.cards.map((c) => gameDateFromDb(c.dealtOn))),
    }),
    questsCompleted: await prisma.quest.count({ where: { characterId: character.id, status: "COMPLETED" } }),
    completedQuests: await completedQuests(character.id),
    achievements: await loadAchievementsView(prisma, character.id, summary.progress.level),
    recaps,
    attributes: await loadAttributesView(prisma, character.id, upkeepAt),
    effects: hasStatusEffects(summary.progress.level)
      ? await loadEffectsView(prisma, { characterId: character.id, gameDate, timeZone: character.timeZone, now })
      : null,
    sleepCheckIn: await sleepCheckInView(character, { level: summary.progress.level, gameDate, now }),
    ...(await loadLogin(character, { now, count: streak.count, askAbout })),
    streak,
    namedStreaks: await namedStreakViews(character, now, askAbout),
    dayEnded: await isDayEnded(prisma, character.id, gameDate),
    yesterdayQuestion: askAbout === null ? null : { dayId: pastDayId(character.id, askAbout), gameDate: askAbout },
  };
}

/**
 * Ends the Elite quests whose time is up, and deals the slots that are empty and don't have to
 * wait: those, an Elite slot whose wait is over or that just opened, and a slot that full load
 * pools left empty (nothing, while that's still so).
 */
async function settleSlots(characterId: string, now: Date, rng: Rng): Promise<{ expired: number; dealt: GameEvent[] }> {
  return underCharacterLock(characterId, async (tx) => {
    const expired = await expireEliteQuests(tx, characterId, now);
    const { totalXp, levelReached } = await tx.character.findUniqueOrThrow({
      where: { id: characterId },
      select: { totalXp: true, levelReached: true },
    });
    const { level } = characterSummary(totalXp, levelReached).progress;
    return { expired, dealt: await dealMissingOffers(tx, { characterId, level, now, rng }) };
  });
}

/** Runs `work` in one transaction with the character row locked, so two sheet loads can't both do it. */
function underCharacterLock<T>(characterId: string, work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Character" WHERE id = ${characterId} FOR UPDATE`;
    return work(tx);
  }, TRANSACTION_OPTIONS);
}

type OfferRow = Prisma.QuestOfferGetPayload<{
  include: {
    cards: {
      include: {
        activity: { include: { skill: true } };
        changedActivity: { include: { skill: true } };
        mentorLine: true;
        changedMentorLine: true;
      };
    };
    sourceSkill: { select: { name: true } };
    sourceOwnActivity: { select: { name: true } };
  };
}>;

/** Rerolls a slot has left today, from its saved row. */
export function rerollsLeft(
  rows: readonly { slotIndex: number; gameDate: Date; used: number }[],
  slotIndex: number,
  today: GameDate,
): number {
  const row = rows.find((r) => r.slotIndex === slotIndex);
  return slotRerollsLeft(row ? { gameDate: gameDateFromDb(row.gameDate), count: row.used } : null, today);
}

/** What an offer was created from, or null for a Random one. */
function sourceView(offer: OfferRow): CreatedOfferView["source"] | null {
  const source = offerSource(offer);
  switch (source.kind) {
    case "RANDOM":
      return null;
    case "ATTRIBUTE":
      return { kind: "ATTRIBUTE", id: source.attribute, name: ATTRIBUTE_INFO[source.attribute].name };
    case "SKILL":
      return { kind: "SKILL", id: source.skillId, name: offer.sourceSkill?.name ?? "" };
    case "OWN":
      return { kind: "OWN", id: source.ownActivityId, name: offer.sourceOwnActivity?.name ?? "" };
  }
}

/** How each card shows, with whether it can be picked and whether its load pool is full today. */
async function cardViews(
  character: { id: string; exerciseLimitation: ExerciseLimitation | null },
  today: GameDate,
  now: Date,
): Promise<(card: OfferRow["cards"][number], kind: OfferRow["kind"]) => QuestCardView> {
  const [activeQuests, modifiedToday, fullPools] = await Promise.all([
    activeQuestVersions(prisma, character.id, true),
    modifiedGroupsOn(prisma, character.id, today),
    fullPoolsToday(prisma, character.id, now),
  ]);
  return (card, kind) => {
    const { activity, targetAmount, xpReward, modified } = cardNow(card);
    const isElite = kind === "ELITE" && !cardIsRetired(kind, activity);
    const mentor = mentorLineNow(card);
    return {
      position: card.position,
      activityCode: activity.code,
      art: artOf(activity),
      ...shownActivity(activity),
      skillName: activity.skill.name,
      category: activity.category,
      targetAmount,
      sessions: isElite ? eliteSessions(toQuestActivity(activity)) : null,
      xpReward,
      safetyNote: activity.safetyNote,
      mentor: { speaker: mentor.speaker, line: mentor.line },
      dealt: modified
        ? {
            ...shownActivity(card.activity),
            targetAmount: card.targetAmount,
            xpReward: card.xpReward,
          }
        : null,
      blocked: pickBlock({
        activity: toQuestActivity(activity),
        modified,
        activeQuests,
        exerciseLimitation: character.exerciseLimitation,
        modifiedToday,
      }),
      // An Elite quest always pays in full.
      fullPool: kind === "ELITE" ? null : effortPool(poolOf(activity.attribute), fullPools),
    };
  };
}

/** The pool, if it's one of today's full ones. Recovery never fills. */
function effortPool(pool: LoadPool, full: ReadonlySet<LoadPool>): EffortPool | null {
  return pool !== "RECOVERY" && full.has(pool) ? pool : null;
}

type QuestRow = Prisma.QuestGetPayload<{
  include: {
    objectives: {
      include: {
        activity: { include: { skill: { select: { name: true } } } };
        progress: { select: { amountCounted: true } };
      };
    };
  };
}>;

/** What a quest pays with room in its load pool and no buffs: its card's XP times its rarity. */
function fullXp(quest: { kind: QuestRow["kind"]; xpReward: number }, rarity: QuestRow["rarity"]): number {
  return questXp({ type: quest.kind, baseXp: quest.xpReward, rarity, poolMultiplier: 1 });
}

/** The upgrade question: the quest as it was picked beside what it would become. */
async function upgradeOfferView(
  character: { id: string; exerciseLimitation: ExerciseLimitation | null },
  quest: QuestRow,
): Promise<UpgradeOfferView> {
  const upgrade = await waitingUpgrade(prisma, {
    characterId: character.id,
    exerciseLimitation: character.exerciseLimitation,
    quest,
  });
  const about = upgrade
    ? await prisma.activity.findMany({
        where: { id: { in: upgrade.objectives.map((o) => o.activityId) } },
        select: {
          id: true,
          name: true,
          unit: true,
          versionsDifferBy: true,
          safetyNote: true,
          activityGroup: true,
          likeGroup: true,
          specialization: true,
          attribute: true,
        },
      })
    : [];
  const ask = (
    activity: Parameters<typeof shownActivity>[0] & Parameters<typeof artOf>[0] & { safetyNote: string | null },
    { targetAmount, sessions }: { targetAmount: number; sessions: number | null },
  ): QuestAskView => ({
    art: artOf(activity),
    ...shownActivity(activity),
    targetAmount,
    sessions,
    safetyNote: activity.safetyNote,
  });
  return {
    questId: quest.id,
    kind: quest.kind,
    picked: { asks: quest.objectives.map((o) => ask(o.activity, o)), xpReward: quest.xpReward },
    upgrade: upgrade && {
      rarity: upgrade.rarity,
      asks: upgrade.objectives.map((o) => ask(about.find((a) => a.id === o.activityId)!, o)),
      xpReward: fullXp(quest, upgrade.rarity),
    },
  };
}

function questView(quest: QuestRow, stale: boolean): ActiveQuestView {
  // Standard quests have exactly one objective.
  const objective = quest.objectives[0];
  const counted = objective.progress.reduce((sum, p) => sum + p.amountCounted, 0);
  return {
    id: quest.id,
    rarity: quest.rarity,
    activityCode: objective.activity.code,
    art: artOf(objective.activity),
    ...shownActivity(objective.activity),
    skillName: objective.activity.skill.name,
    pickedAt: quest.pickedAt.toISOString(),
    targetAmount: objective.targetAmount,
    progress: Math.min(counted, objective.targetAmount),
    remaining: amountStillNeeded(objective.targetAmount, counted, objective.activity.maxAmountPerLog),
    stale,
    xpReward: fullXp(quest, quest.rarity),
    safetyNote: objective.activity.safetyNote,
    mentor: { speaker: quest.speaker, line: quest.flavorText },
  };
}

function eliteQuestView(
  quest: QuestRow,
  states: readonly EliteObjectiveProgress[],
  today: GameDate,
  /** Yesterday, once it has closed. */
  yesterday: GameDate | null,
): ActiveEliteQuestView {
  const endsOn = gameDateFromDb(quest.endsOn!);
  const waitsFor = endsOn < today ? yesterday : null;
  return {
    id: quest.id,
    rarity: quest.rarity,
    objectives: quest.objectives.map((o, i) => {
      const state = states[i];
      // A session is one day's, so what's left of it starts over each day. One that waits can only
      // use its last day.
      const todayAmount = state.days.find((d) => d.gameDate === (waitsFor ?? today))?.amount ?? 0;
      const sessionDone = todayAmount >= o.targetAmount;
      const counted = o.sessions === null ? state.progress : sessionDone ? 0 : todayAmount;
      return {
        id: o.id,
        activityCode: o.activity.code,
        art: artOf(o.activity),
        ...shownActivity(o.activity),
        skillName: o.activity.skill.name,
        amount: o.targetAmount,
        sessions: o.sessions,
        progress: state.progress,
        needed: state.needed,
        done: state.complete,
        today: o.sessions === null ? null : { amount: todayAmount, sessionDone },
        remaining: amountStillNeeded(o.targetAmount, counted, o.activity.maxAmountPerLog),
        safetyNote: o.activity.safetyNote,
      };
    }),
    endsOn,
    daysLeft: eliteDaysLeft(endsOn, today),
    waitsFor: waitsFor === null ? null : { dayId: pastDayId(quest.characterId, waitsFor), gameDate: waitsFor },
    xpReward: fullXp(quest, quest.rarity),
    mentor: { speaker: quest.speaker, line: quest.flavorText },
  };
}

/** How many completed quests the quest log shows. A display limit, not a game rule. */
const COMPLETED_QUESTS_SHOWN = 20;

async function completedQuests(characterId: string): Promise<CompletedQuestView[]> {
  const quests = await prisma.quest.findMany({
    where: { characterId, status: "COMPLETED" },
    orderBy: { completedAt: "desc" },
    take: COMPLETED_QUESTS_SHOWN,
    include: { objectives: { orderBy: OBJECTIVE_ORDER, include: { activity: { select: { name: true, unit: true, versionsDifferBy: true, activityGroup: true, likeGroup: true, specialization: true, attribute: true } } } } },
  });
  const paid = await questXpPaid(prisma, characterId, quests.map((q) => q.id));
  return quests.map((q) => ({
    id: q.id,
    kind: q.kind,
    rarity: q.rarity,
    art: artOf(q.objectives[0].activity),
    ...shownActivity(q.objectives[0].activity),
    related: q.objectives.slice(1).map((o) => shownActivity(o.activity).activityName),
    targetAmount: q.objectives[0].targetAmount,
    sessions: q.objectives[0].sessions,
    xpPaid: paid.get(q.id) ?? 0,
    completedAt: (q.completedAt ?? q.pickedAt).toISOString(),
  }));
}
