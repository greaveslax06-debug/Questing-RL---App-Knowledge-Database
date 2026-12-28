import "server-only";
import { prisma } from "@/server/db";
import { EFFECTS, SLEEP_CHECK_IN } from "@/server/game/config";
import { effectSummary } from "@/server/game/effects";
import type { GameDate } from "@/server/game/gameDay";
import { characterProgress } from "@/server/game/levels";
import type { Rng } from "@/server/game/quests";
import { progressEvents } from "@/server/game/rewards";
import { xpWhenItLeftNow } from "@/server/game/skillSwaps";
import { checkInMasteryXp, isCheckInOpen } from "@/server/game/sleep";
import { hasStatusEffects } from "@/server/game/slots";
import { awardAtDayChange } from "@/server/services/achievements";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayClock, dayState, gameDateFromDb, gameDateToDb, type DayClockRow } from "@/server/services/day";
import { firstTrainedAt } from "@/server/services/mastery";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { loadMastery, masteryNow, type Mastery } from "@/server/services/upkeep";
import type { SleepRating } from "@/lib/sleep";
import type { CharacterResponse, GameEvent, SleepCheckInView } from "@/lib/types";

// The morning sleep check-in (docs/SLEEP_SYSTEM.md, R6.4 of docs/IMPLEMENTATION_SPEC.md). One
// per character and game date, and the server sets the date. The rating gives Well Rested
// (services/effects.ts) and Sleep mastery XP, which stays hidden until Sleep is in a slot.

type Result = { ok: true; response: CharacterResponse } | ServiceError;

/** Locks the character and gives today's date, or refuses if today's check-in isn't open to them. */
async function openCheckIn(tx: Tx, userId: string, now: Date) {
  const character = await lockCharacter(tx, userId);
  if (!hasStatusEffects(characterProgress(character.totalXp, character.levelReached).level)) {
    refuse(409, "CHECK_IN_LOCKED", "The morning check-in opens at Level 2.");
  }
  if (!isCheckInOpen(now, dayClock(character))) {
    refuse(409, "CHECK_IN_CLOSED", "The night isn't over yet. The check-in opens at 3:00 AM.");
  }
  return { characterId: character.id, gameDate: gameDateToDb(dayState(character, now).gameDate) };
}

async function runCheckIn(userId: string, now: Date, action: (tx: Tx) => Promise<GameEvent[]>): Promise<Result> {
  let events: GameEvent[];
  try {
    events = await prisma.$transaction(action, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after a check-in");
  return { ok: true, response: { character, events } };
}

/**
 * Records how the player slept, or changes today's rating. The buff follows the new rating from
 * now on, and the mastery XP is corrected to it, so it's never paid twice (EX-STREAK-004,
 * EX-BUFF-005). XP already earned with the old rating stays.
 */
export function checkIn(userId: string, rating: SleepRating, now: Date, rng: Rng): Promise<Result> {
  return runCheckIn(userId, now, async (tx) => {
    const { characterId, gameDate } = await openCheckIn(tx, userId, now);
    const key = { characterId_gameDate: { characterId, gameDate } };
    const before = await tx.sleepCheckIn.findUnique({ where: key });
    if (before?.rating === rating) return [];

    const mastery = await masteryNow(tx, characterId, now);
    const masteryXp = checkInMasteryXp(rating);
    const change = { create: { rating, ratedAt: now } };
    await tx.sleepCheckIn.upsert({
      where: key,
      create: { characterId, gameDate, rating, masteryXp, checkedInAt: now, changes: change },
      update: { rating, masteryXp, changes: change },
    });
    return trainSleep(tx, { characterId, gameDate, xp: masteryXp - (before?.masteryXp ?? 0), mastery, now, rng });
  });
}

/** Adds (or takes back) Sleep mastery XP, with its moments and achievements if Sleep is in a slot. */
async function trainSleep(
  tx: Tx,
  params: {
    characterId: string;
    gameDate: Date;
    xp: number;
    /** Before the check-in. */
    mastery: Mastery;
    now: Date;
    rng: Rng;
  },
): Promise<GameEvent[]> {
  const { characterId, gameDate, xp, mastery, now, rng } = params;
  if (xp === 0) return [];
  const skill = await tx.skill.findUniqueOrThrow({ where: { name: SLEEP_CHECK_IN.skillName } });
  const row = await tx.characterSkill.upsert({
    where: { characterId_skillId: { characterId, skillId: skill.id } },
    create: { characterId, skillId: skill.id },
    update: {},
  });
  const firstLoggedAt = await firstTrainedAt(tx, characterId, skill);
  const totalXp = row.totalXp + xp;
  await tx.characterSkill.update({
    where: { id: row.id },
    data: { totalXp, firstLoggedAt, xpWhenItLeft: xpWhenItLeftNow(row.xpWhenItLeft, totalXp) },
  });

  const before = mastery.of(skill.id);
  const after = (await loadMastery(tx, characterId, mastery)).of(skill.id);
  const slot = await tx.skillSlot.findFirst({ where: { characterId, skillId: skill.id }, select: { id: true } });
  const { events } = progressEvents({
    characterXpBefore: 0,
    characterXpAfter: 0,
    levelReached: 1,
    skills: slot
      ? [
          {
            skillId: skill.id,
            skillName: skill.name,
            xpBefore: before.total,
            xpAfter: after.total,
            bestBefore: before.best,
            unlockedBefore: row.firstLoggedAt !== null,
            unlockedAfter: firstLoggedAt !== null,
          },
        ]
      : [],
  });
  // Mastery achievements. One already earned stays when a rating is lowered.
  return [...events, ...(await awardAtDayChange(tx, { characterId, gameDate, now, backfill: false, rng }))];
}

/** Puts the morning question away for the day. The check-in stays on the character sheet. */
export function skipCheckIn(userId: string, now: Date): Promise<Result> {
  return runCheckIn(userId, now, async (tx) => {
    const { characterId, gameDate } = await openCheckIn(tx, userId, now);
    await tx.character.update({ where: { id: characterId }, data: { sleepSkippedOn: gameDate } });
    return [];
  });
}

/** Today's check-in for the character sheet, or null while it isn't open to the player. */
export async function sleepCheckInView(
  character: DayClockRow & { id: string; sleepSkippedOn: Date | null },
  params: { level: number; gameDate: GameDate; now: Date },
): Promise<SleepCheckInView | null> {
  const { level, gameDate, now } = params;
  if (!hasStatusEffects(level) || !isCheckInOpen(now, dayClock(character))) return null;
  const done = await prisma.sleepCheckIn.findUnique({
    where: { characterId_gameDate: { characterId: character.id, gameDate: gameDateToDb(gameDate) } },
    select: { rating: true },
  });
  const rating = done?.rating ?? null;
  const percent = rating === null ? 0 : EFFECTS.WELL_RESTED.percent[rating];
  const skipped = character.sleepSkippedOn !== null && gameDateFromDb(character.sleepSkippedOn) === gameDate;
  return {
    rating,
    does: percent > 0 ? effectSummary({ effect: "WELL_RESTED", percent, strained: [] }) : null,
    askNow: rating === null && !skipped,
  };
}
