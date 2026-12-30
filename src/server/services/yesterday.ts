import "server-only";
import { prisma } from "@/server/db";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { pastDayId, pastDays, settleYesterdayQuestion } from "@/server/services/day";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter } from "@/server/services/tx";
import type { CharacterResponse, GameEvent } from "@/lib/types";

// The question about yesterday (docs/LOGOUT_RITUAL.md, Logging for Another Day; R12.0 of
// docs/IMPLEMENTATION_SPEC.md): "Nothing logged yesterday. Add something?". Logging to that day
// answers it (services/logs.ts), and so does Not now. The day can still be logged to either way.

/** Puts the question away. An answer to an older question, from a screen left open, changes nothing. */
export async function skipYesterday(
  userId: string,
  dayId: string,
  now: Date,
): Promise<{ ok: true; response: CharacterResponse } | ServiceError> {
  try {
    await prisma.$transaction(async (tx) => {
      const character = await lockCharacter(tx, userId);
      const { askAbout } = await pastDays(tx, character.id, now);
      if (askAbout === null || pastDayId(character.id, askAbout) !== dayId) return;
      await settleYesterdayQuestion(tx, character.id, askAbout, now);
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  // The streak news that waited for the answer comes with the sheet.
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after answering about yesterday");
  return { ok: true, response: { character, events } };
}
