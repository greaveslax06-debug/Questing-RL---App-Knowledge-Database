import "server-only";
import { prisma } from "@/server/db";
import { changeTimeZone } from "@/server/game/gameDay";
import { changeIntake } from "@/server/game/intake";
import { creditAttributes } from "@/server/services/attributes";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayClock, dayState, gameDateToDb } from "@/server/services/day";
import {
  INTAKE_INCLUDE,
  intakeAnswers,
  intakeColumns,
  intakeProblem,
  interestRows,
  trainingColumns,
} from "@/server/services/intake";
import { interestNames } from "@/server/services/skills";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, type Tx } from "@/server/services/tx";
import type { Avatar } from "@/lib/avatars";
import type { DaySettingsInput } from "@/lib/character";
import type { IntakeChange } from "@/lib/intake";
import type { CharacterResponse, GameEvent, SettingsOutcome } from "@/lib/types";

// The player's settings: intake answers (docs/CHARACTER_CREATION.md), time zone and sleep
// schedule (docs/DAYS_AND_TIME_ZONES.md). All of them apply straight away. The time zone
// comes from the player's device, checked each time the character sheet loads. The sleep
// schedule doesn't move the day.

type Result = { ok: true; response: CharacterResponse & { outcome: SettingsOutcome } } | ServiceError;

/** PATCH: save a new bedtime and wake time. */
export async function changeSleepSchedule(userId: string, input: DaySettingsInput, now: Date): Promise<Result> {
  return saveSettings(userId, now, async (tx) => {
    const { id } = await lockCharacter(tx, userId);
    const current = await tx.character.findUniqueOrThrow({ where: { id }, select: { bedtime: true, wakeTime: true } });
    if (current.bedtime === input.bedtime && current.wakeTime === input.wakeTime) return "NOTHING_CHANGED";
    await tx.character.update({ where: { id }, data: { bedtime: input.bedtime, wakeTime: input.wakeTime } });
    return "SAVED";
  });
}

/** PATCH: choose an avatar, or switch to another. It's free, and changes nothing but the look. */
export async function changeAvatar(userId: string, avatar: Avatar, now: Date): Promise<Result> {
  return saveSettings(userId, now, async (tx) => {
    const { id } = await lockCharacter(tx, userId);
    const current = await tx.character.findUniqueOrThrow({ where: { id }, select: { avatar: true } });
    if (current.avatar === avatar) return "NOTHING_CHANGED";
    await tx.character.update({ where: { id }, data: { avatar } });
    return "SAVED";
  });
}

/**
 * PATCH: answer the intake, or change answers later. A changed birth year or training
 * frequency counts from today's game date on: earlier days keep the answers they had.
 */
export async function changeIntakeAnswers(userId: string, change: IntakeChange, now: Date): Promise<Result> {
  return saveSettings(userId, now, async (tx) => {
    const locked = await lockCharacter(tx, userId);
    const characterId = locked.id;
    const current = await tx.character.findUniqueOrThrow({ where: { id: characterId }, include: INTAKE_INCLUDE });
    const today = dayState(locked, now).gameDate;
    const result = changeIntake({
      current: intakeAnswers(current),
      change,
      today,
      catalog: change.interests ? await interestNames(tx) : new Set(),
    });
    if (!result.ok) throw new Refusal(intakeProblem(result.reason));
    if (!result.changed) return "NOTHING_CHANGED";

    await tx.character.update({ where: { id: characterId }, data: intakeColumns(result.answers) });
    if (result.interestsChanged) {
      await tx.characterInterest.deleteMany({ where: { characterId } });
      await tx.characterInterest.createMany({
        data: interestRows(result.answers, now).map((row) => ({ characterId, ...row })),
      });
    }
    if (result.trainingChanged) {
      const fromGameDate = gameDateToDb(today);
      const answers = trainingColumns(result.answers);
      await tx.trainingAnswers.upsert({
        where: { characterId_fromGameDate: { characterId, fromGameDate } },
        create: { characterId, fromGameDate, ...answers },
        update: answers,
      });
      // Today's logs may already have been credited with the old answers.
      await creditAttributes(tx, characterId, today, { today, settledThrough: null });
    }
    return "SAVED";
  });
}

/** Runs a settings change in one transaction and answers with the updated character sheet. */
async function saveSettings(
  userId: string,
  now: Date,
  change: (tx: Tx) => Promise<SettingsOutcome>,
): Promise<Result> {
  let outcome: SettingsOutcome;
  try {
    outcome = await prisma.$transaction(change, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after a settings change");
  return { ok: true, response: { character, events, outcome } };
}

/**
 * Moves the character to the device's time zone when it differs from the saved one, and
 * returns the notice to show. Game dates never go backward, and dates the move skips are
 * passed over (`changeTimeZone`). Does nothing for a user with no character.
 */
export async function followDeviceTimeZone(userId: string, timeZone: string, now: Date): Promise<GameEvent[]> {
  // Most loads change nothing, so check before taking the lock.
  const saved = await prisma.character.findUnique({ where: { userId }, select: { timeZone: true } });
  if (!saved || saved.timeZone === timeZone) return [];

  return prisma.$transaction(async (tx): Promise<GameEvent[]> => {
    const character = await lockCharacter(tx, userId);
    if (character.timeZone === timeZone) return [];
    const { clock, passedOver } = changeTimeZone(now, dayClock(character), timeZone);
    await tx.character.update({
      where: { id: character.id },
      data: {
        timeZone: clock.timeZone,
        floorDate: clock.floorDate === null ? character.floorDate : gameDateToDb(clock.floorDate),
      },
    });
    if (passedOver.length > 0) {
      await tx.passedOverDate.createMany({
        data: passedOver.map((date) => ({ characterId: character.id, gameDate: gameDateToDb(date) })),
        skipDuplicates: true,
      });
    }
    return [{ type: "TIME_ZONE_CHANGED", timeZone }];
  }, TRANSACTION_OPTIONS);
}
