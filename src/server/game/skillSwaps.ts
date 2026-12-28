// Swapping the skill in a slot, and suggesting skills for one (docs/LEVEL_UNLOCKS.md, Skill
// slots; R10.1 of docs/IMPLEMENTATION_SPEC.md).

import { SKILL_SWAPS } from "./config";
import { shiftGameDate, type GameDate } from "./gameDay";
import { skillProgress } from "./levels";

/**
 * The game date a slot can be swapped again, or null when it can be now. The 14 days start at a
 * swap and never at a first fill, so each slot's first swap is always open. The date is fixed at the
 * swap: swapped on the 1st, the slot opens again as the 15th begins.
 */
export function nextSwapOn(lastSwappedOn: GameDate | null, today: GameDate): GameDate | null {
  if (lastSwappedOn === null) return null;
  const opensOn = shiftGameDate(lastSwappedOn, SKILL_SWAPS.everyDays);
  return opensOn > today ? opensOn : null;
}

export type FilledSlot = { slotIndex: number; skillId: string; lastSwappedOn: GameDate | null };

export type SwapResult =
  | { ok: true; oldSkillId: string }
  | { ok: false; reason: "SLOT_EMPTY" | "ALREADY_SLOTTED" }
  | { ok: false; reason: "SWAPPED_RECENTLY"; opensOn: GameDate };

/** Swaps a filled slot's skill for one that isn't in any slot, once every 14 days per slot. */
export function swapSkill(params: {
  slotIndex: number;
  skillId: string;
  filled: readonly FilledSlot[];
  today: GameDate;
}): SwapResult {
  const slot = params.filled.find((s) => s.slotIndex === params.slotIndex);
  if (!slot) return { ok: false, reason: "SLOT_EMPTY" };
  // Before the slot's own skill is looked at, so a second tap on the same swap says when.
  const opensOn = nextSwapOn(slot.lastSwappedOn, params.today);
  if (opensOn !== null) return { ok: false, reason: "SWAPPED_RECENTLY", opensOn };
  if (params.filled.some((s) => s.skillId === params.skillId)) return { ok: false, reason: "ALREADY_SLOTTED" };
  return { ok: true, oldSkillId: slot.skillId };
}

/** The first game date whose logs count toward suggestions. */
export function suggestionsFrom(today: GameDate): GameDate {
  return shiftGameDate(today, -SKILL_SWAPS.suggestFromDays);
}

/**
 * The skills to suggest for an empty slot or a swap: the ones not in a slot with the most logs,
 * most first. On a tie, the one logged last comes first. Pass the logs of the last 90 days, one
 * entry per skill or several to add up.
 */
export function suggestSkills(
  logged: readonly { skillId: string; logs: number; lastLoggedAt: Date }[],
  slottedSkillIds: ReadonlySet<string>,
): string[] {
  const bySkill = new Map<string, { logs: number; last: number }>();
  for (const { skillId, logs, lastLoggedAt } of logged) {
    if (slottedSkillIds.has(skillId)) continue;
    const sum = bySkill.get(skillId) ?? { logs: 0, last: 0 };
    bySkill.set(skillId, { logs: sum.logs + logs, last: Math.max(sum.last, lastLoggedAt.getTime()) });
  }
  return [...bySkill]
    .filter(([, { logs }]) => logs > 0)
    .sort(([idA, a], [idB, b]) => b.logs - a.logs || b.last - a.last || (idA < idB ? -1 : 1))
    .slice(0, SKILL_SWAPS.maxSuggestions)
    .map(([skillId]) => skillId);
}

/**
 * The mastery a skill counts with toward achievements. One that has left its slot counts with
 * what it had then: what it has earned since is out of sight, and counts once it's back in a slot.
 */
export function countedMastery(skill: { totalXp: number; started: boolean; xpWhenItLeft: number | null }): number {
  const { totalXp, started, xpWhenItLeft } = skill;
  if (xpWhenItLeft === null) return skillProgress(totalXp, started).level;
  // One that left before its first log hadn't started, whatever was logged since.
  return skillProgress(xpWhenItLeft, started && xpWhenItLeft > 0).level;
}

/**
 * What a skill out of its slot left with, after its mastery XP changed. New XP doesn't add to it.
 * XP taken back below it does lower it, for good, so mastery earned out of sight never fills in
 * for a log that was deleted.
 */
export function xpWhenItLeftNow(xpWhenItLeft: number | null, totalXp: number): number | null {
  return xpWhenItLeft === null ? null : Math.min(xpWhenItLeft, totalXp);
}
