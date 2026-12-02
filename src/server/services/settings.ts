import "server-only";
import { prisma } from "@/server/db";
import { scheduleSettingsChange } from "@/server/game/gameDay";
import { sameDaySettings } from "@/server/game/newDay";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { daySchedule, settlePendingSettings } from "@/server/services/day";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse } from "@/server/services/tx";
import type { DaySettingsInput } from "@/lib/character";
import type { CharacterResponse } from "@/lib/types";

// Changing the time zone or sleep schedule (docs/DAYS_AND_TIME_ZONES.md). The change waits
// for the next day change and never reopens a past day; one change per game day, and a
// game day lasts at least 20 hours (EX-STREAK-002). The server decides when it applies.

type Result = { ok: true; response: CharacterResponse } | ServiceError;

export async function changeDaySettings(userId: string, input: DaySettingsInput, now: Date): Promise<Result> {
  try {
    await prisma.$transaction(async (tx) => {
      const locked = await lockCharacter(tx, userId);
      const stored = await tx.character.findUniqueOrThrow({
        where: { id: locked.id },
        select: { lastSettingsChangeAt: true },
      });
      // A change whose first day is over becomes current, so a new one can wait in its place.
      const character = await settlePendingSettings(tx, locked, now);
      const schedule = daySchedule(character);

      const effective = schedule.pending?.settings ?? schedule.current;
      if (sameDaySettings(effective, input)) {
        refuse(400, "NO_CHANGE", "Those are already your settings.");
      }

      const result = scheduleSettingsChange(now, schedule, stored.lastSettingsChangeAt, input);
      if (!result.ok) {
        if (result.reason === "INVALID_SETTINGS") {
          refuse(400, "INVALID_SETTINGS", "Pick a time zone from the list and a bedtime different from your wake time.");
        }
        if (result.reason === "CHANGE_PENDING") {
          refuse(
            409,
            "CHANGE_PENDING",
            "Your last change is still settling in. You can change your day again once its first day is over.",
          );
        }
        refuse(409, "ALREADY_CHANGED_TODAY", "Your day settings already changed today. Try again after the next day change.");
      }

      await tx.character.update({
        where: { id: character.id },
        data: {
          pendingTimeZone: input.timeZone,
          pendingBedtime: input.bedtime,
          pendingWakeTime: input.wakeTime,
          pendingEffectiveAt: result.effectiveAt,
          lastSettingsChangeAt: now,
        },
      });
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }

  const character = await getCharacterSheet(userId, now);
  if (!character) throw new Error("Character missing after a settings change");
  return { ok: true, response: { character, events: [] } };
}
