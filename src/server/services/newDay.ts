import "server-only";
import { prisma } from "@/server/db";
import { gameDayAt } from "@/server/game/gameDay";
import { characterProgress } from "@/server/game/levels";
import { newDayChoiceQuests, resolveNewDayChoices, type NewDayChoice } from "@/server/game/newDay";
import type { Rng } from "@/server/game/quests";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { daySchedule, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { dealMissingOffers } from "@/server/services/offers";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse } from "@/server/services/tx";
import type { CharacterResponse, GameEvent } from "@/lib/types";

// The new-day choice (docs/QUEST_SYSTEM.md, Running a Quest). At the first visit of a new
// game day the player keeps or swaps each unfinished Standard quest. Swapping drops the
// quest and its progress and deals a new offer for the slot. It's the only way to swap,
// and it's made once per game day.

type Result = { ok: true; response: CharacterResponse } | ServiceError;

export async function submitNewDayChoice(
  userId: string,
  choices: readonly { questId: string; choice: NewDayChoice }[],
  now: Date,
  rng: Rng,
): Promise<Result> {
  let events: GameEvent[];
  try {
    events = await prisma.$transaction(async (tx) => {
      const character = await lockCharacter(tx, userId);
      const today = gameDayAt(now, daySchedule(character));
      const [state, active] = await Promise.all([
        tx.character.findUniqueOrThrow({ where: { id: character.id }, select: { lastNewDayGameDate: true } }),
        tx.quest.findMany({
          where: { characterId: character.id, kind: "STANDARD", status: "ACTIVE" },
          select: { id: true, slotIndex: true, pickedAt: true },
        }),
      ]);

      const quests = newDayChoiceQuests({
        gameDate: today.gameDate,
        dayStartsAt: today.startsAt,
        lastChoiceGameDate: state.lastNewDayGameDate ? gameDateFromDb(state.lastNewDayGameDate) : null,
        activeQuests: active,
      });
      if (quests.length === 0) {
        refuse(409, "NO_CHOICE_WAITING", "There's no new-day choice waiting. Your quests carry on as they are.");
      }

      const resolved = resolveNewDayChoices(quests, choices);
      if (!resolved.ok) {
        refuse(409, "QUEST_NOT_IN_CHOICE", "That quest isn't part of today's choice. Refresh to see your quests.");
      }

      for (const quest of resolved.swap) {
        // Kept for history; only active quests count logs, so its progress is dropped.
        await tx.quest.update({
          where: { id: quest.id },
          data: { status: "SWAPPED", activeSlotKey: null, swappedAt: now },
        });
      }
      await tx.character.update({
        where: { id: character.id },
        data: { lastNewDayGameDate: gameDateToDb(today.gameDate) },
      });
      return dealMissingOffers(tx, {
        characterId: character.id,
        level: characterProgress(character.totalXp, character.levelReached).level,
        alsoSlots: resolved.swap.map((q) => q.slotIndex),
        rng,
      });
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }

  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after the new-day choice");
  return { ok: true, response: { character, events } };
}
