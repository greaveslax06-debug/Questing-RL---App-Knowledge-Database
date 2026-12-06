import "server-only";
import { prisma } from "@/server/db";
import { cancelSettingsChange, planSettingsChange } from "@/server/game/gameDay";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { daySchedule, settlePendingSettings } from "@/server/services/day";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import type { DaySettingsInput } from "@/lib/character";
import type { CharacterResponse, GameEvent, SettingsOutcome } from "@/lib/types";

// Changing the time zone or sleep schedule (docs/DAYS_AND_TIME_ZONES.md). A change waits
// for the next day change and never reopens a past day. While it waits it can be
// replaced or cancelled at no cost; on the game day it takes effect, no new change can
// be made (decided 12/05/2026). A game day lasts at least 20 hours (EX-STREAK-002). The
// server decides when a change applies.

type Result = { ok: true; response: CharacterResponse & { outcome: SettingsOutcome } } | ServiceError;

const NO_PENDING = {
  pendingTimeZone: null,
  pendingBedtime: null,
  pendingWakeTime: null,
  pendingEffectiveAt: null,
} as const;

const CHANGED_TODAY_MESSAGE =
  "Your new day settings took effect today. You can change them again after your next day change.";

/** Locks the character and makes a change whose first day is over current. */
async function loadSchedule(tx: Tx, userId: string, now: Date) {
  const locked = await lockCharacter(tx, userId);
  const character = await settlePendingSettings(tx, locked, now);
  return { character, schedule: daySchedule(character) };
}

async function respond(userId: string, now: Date, outcome: SettingsOutcome): Promise<Result> {
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after a settings change");
  return { ok: true, response: { character, events, outcome } };
}

/** PATCH: save new settings to wait for the next day change (or replace the waiting ones). */
export async function changeDaySettings(userId: string, input: DaySettingsInput, now: Date): Promise<Result> {
  let outcome: SettingsOutcome;
  try {
    outcome = await prisma.$transaction(async (tx) => {
      const { character, schedule } = await loadSchedule(tx, userId, now);
      const plan = planSettingsChange(now, schedule, input);

      switch (plan.action) {
        case "REFUSE":
          if (plan.reason === "INVALID_SETTINGS") {
            refuse(400, "INVALID_SETTINGS", "Pick a time zone from the list and a bedtime different from your wake time.");
          }
          refuse(409, "CHANGED_TODAY", CHANGED_TODAY_MESSAGE);
        case "NOTHING_CHANGED":
          return "NOTHING_CHANGED";
        case "CANCEL":
          await tx.character.update({ where: { id: character.id }, data: NO_PENDING });
          return "CANCELLED";
        case "SCHEDULE":
          await tx.character.update({
            where: { id: character.id },
            data: {
              pendingTimeZone: input.timeZone,
              pendingBedtime: input.bedtime,
              pendingWakeTime: input.wakeTime,
              pendingEffectiveAt: plan.effectiveAt,
              lastSettingsChangeAt: now,
            },
          });
          return plan.replaces ? "REPLACED" : "SCHEDULED";
      }
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  return respond(userId, now, outcome);
}

/** DELETE: cancel the waiting change, keeping the current settings. */
export async function cancelDaySettingsChange(userId: string, now: Date): Promise<Result> {
  try {
    await prisma.$transaction(async (tx) => {
      const { character, schedule } = await loadSchedule(tx, userId, now);
      const result = cancelSettingsChange(now, schedule);
      if (!result.ok) {
        if (result.reason === "ALREADY_TOOK_EFFECT") refuse(409, "CHANGED_TODAY", CHANGED_TODAY_MESSAGE);
        refuse(409, "NO_WAITING_CHANGE", "There's no waiting change to cancel.");
      }
      await tx.character.update({ where: { id: character.id }, data: NO_PENDING });
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  return respond(userId, now, "CANCELLED");
}
