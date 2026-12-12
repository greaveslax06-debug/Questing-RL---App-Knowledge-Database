import "server-only";
import { prisma } from "@/server/db";
import { changeTimeZone } from "@/server/game/gameDay";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayClock, gameDateToDb } from "@/server/services/day";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter } from "@/server/services/tx";
import type { DaySettingsInput } from "@/lib/character";
import type { CharacterResponse, GameEvent, SettingsOutcome } from "@/lib/types";

// The player's time zone and sleep schedule (docs/DAYS_AND_TIME_ZONES.md). Both apply
// straight away. The time zone comes from the player's device, checked each time the
// character sheet loads. The sleep schedule is changed in settings, and doesn't move the day.

type Result = { ok: true; response: CharacterResponse & { outcome: SettingsOutcome } } | ServiceError;

/** PATCH: save a new bedtime and wake time. */
export async function changeSleepSchedule(userId: string, input: DaySettingsInput, now: Date): Promise<Result> {
  let outcome: SettingsOutcome;
  try {
    outcome = await prisma.$transaction(async (tx) => {
      const { id } = await lockCharacter(tx, userId);
      const current = await tx.character.findUniqueOrThrow({ where: { id }, select: { bedtime: true, wakeTime: true } });
      if (current.bedtime === input.bedtime && current.wakeTime === input.wakeTime) return "NOTHING_CHANGED";
      await tx.character.update({ where: { id }, data: { bedtime: input.bedtime, wakeTime: input.wakeTime } });
      return "SAVED";
    }, TRANSACTION_OPTIONS);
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
