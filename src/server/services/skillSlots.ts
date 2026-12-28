import "server-only";
import { prisma } from "@/server/db";
import { characterProgress } from "@/server/game/levels";
import type { Rng } from "@/server/game/quests";
import { swapSkill } from "@/server/game/skillSwaps";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayState, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { hideMastery, revealMastery } from "@/server/services/mastery";
import { replaceSkillCards } from "@/server/services/offers";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse, type Tx } from "@/server/services/tx";
import { formatGameDate } from "@/lib/format";
import type { CharacterResponse, GameEvent } from "@/lib/types";

// Swapping the skill in a slot (docs/LEVEL_UNLOCKS.md, Skill slots). Filling an empty one is
// fillEmptySkillSlot (services/character.ts).

/**
 * Swaps a slot's skill for one that isn't in a slot, once every 14 days per slot. The old skill
 * keeps its mastery XP out of sight, and its active quests. Its unpicked cards go, without using
 * a reroll or changing the slot's rarity cap (EX-XP-022). The new skill's mastery shows in one
 * moment. The lock on the character lets one of two swaps at once through.
 */
export async function swapSlotSkill(
  userId: string,
  input: { slotIndex: number; skillId: string },
  now: Date,
  rng: Rng,
): Promise<{ ok: true; response: CharacterResponse } | ServiceError> {
  let events: GameEvent[];
  try {
    events = await prisma.$transaction((tx) => swap(tx, userId, input, now, rng), TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after a skill swap");
  return { ok: true, response: { character, events } };
}

async function swap(
  tx: Tx,
  userId: string,
  { slotIndex, skillId }: { slotIndex: number; skillId: string },
  now: Date,
  rng: Rng,
): Promise<GameEvent[]> {
  const character = await lockCharacter(tx, userId);
  const characterId = character.id;
  const today = dayState(character, now).gameDate;
  if (!(await tx.skill.findUnique({ where: { id: skillId }, select: { id: true } }))) {
    refuse(404, "SKILL_NOT_FOUND", "That skill isn't in the catalog.");
  }
  const filled = await tx.skillSlot.findMany({ where: { characterId } });
  const result = swapSkill({
    slotIndex,
    skillId,
    filled: filled.map((s) => ({ ...s, lastSwappedOn: s.lastSwappedOn && gameDateFromDb(s.lastSwappedOn) })),
    today,
  });
  if (!result.ok) {
    if (result.reason === "SWAPPED_RECENTLY") {
      refuse(409, result.reason, `This slot was swapped a short while ago. It can be swapped again on ${formatGameDate(result.opensOn)}.`);
    }
    if (result.reason === "SLOT_EMPTY") refuse(409, result.reason, "That skill slot is empty. Choose a skill for it instead.");
    refuse(409, result.reason, "You're already training that skill in a slot.");
  }

  // Its activities that wait to be chosen were chosen when it was put in a slot, and stay so.
  const waiting = await tx.activity.findMany({
    where: { skillId: result.oldSkillId, randomPool: "CHOSEN" },
    distinct: ["activityGroup"],
    select: { activityGroup: true },
  });
  await tx.chosenActivity.createMany({
    data: waiting.map(({ activityGroup }) => ({ characterId, activityGroup, chosenAt: now })),
    skipDuplicates: true,
  });

  await hideMastery(tx, { characterId, skillId: result.oldSkillId, gameDate: gameDateToDb(today) });
  await tx.skillSlot.update({
    where: { characterId_slotIndex: { characterId, slotIndex } },
    data: { skillId, assignedAt: now, lastSwappedOn: gameDateToDb(today) },
  });
  const revealed = await revealMastery(tx, { characterId, skillId, gameDate: gameDateToDb(today), now, rng });

  // Read again: an achievement the new skill brought can have raised the level.
  const { totalXp, levelReached } = await tx.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { totalXp: true, levelReached: true },
  });
  const { level } = characterProgress(totalXp, levelReached);
  await replaceSkillCards(tx, { characterId, skillId: result.oldSkillId, level, now, rng });
  return revealed;
}
