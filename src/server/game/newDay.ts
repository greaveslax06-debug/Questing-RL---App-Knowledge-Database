// The new-day choice (docs/QUEST_SYSTEM.md, Running a Quest; docs/DAYS_AND_TIME_ZONES.md,
// What Happens at the Day Change). At the first visit of a new game day the player keeps
// or swaps each unfinished Standard quest. It's worked out on the next request; no timed
// job is needed. Quests can only be swapped here, once per game day.

import type { DaySettings, GameDate } from "./gameDay";

export type NewDayQuest = { id: string; slotIndex: number; pickedAt: Date };

export type NewDayChoice = "KEEP" | "SWAP";

/**
 * The quests in today's new-day choice, by slot: every active quest picked before this
 * game day started, unless the choice was already made today. Empty means no choice is
 * waiting. A quest picked today isn't part of it: it hasn't been left unfinished yet.
 */
export function newDayChoiceQuests<Q extends NewDayQuest>(params: {
  gameDate: GameDate;
  dayStartsAt: Date;
  lastChoiceGameDate: GameDate | null;
  activeQuests: readonly Q[];
}): Q[] {
  if (params.lastChoiceGameDate !== null && params.lastChoiceGameDate >= params.gameDate) return [];
  return params.activeQuests
    .filter((q) => q.pickedAt < params.dayStartsAt)
    .sort((a, b) => a.slotIndex - b.slotIndex);
}

export type ResolvedChoices<Q> =
  | { ok: true; keep: Q[]; swap: Q[] }
  | { ok: false; reason: "UNKNOWN_QUEST" | "DUPLICATE_QUEST" };

/**
 * Applies the player's answers to the quests in the choice. A quest left out is kept, so
 * the choice can never lose a quest by accident. An answer for any other quest is refused.
 */
export function resolveNewDayChoices<Q extends NewDayQuest>(
  quests: readonly Q[],
  choices: readonly { questId: string; choice: NewDayChoice }[],
): ResolvedChoices<Q> {
  const byId = new Map(quests.map((q) => [q.id, q]));
  const answers = new Map<string, NewDayChoice>();
  for (const c of choices) {
    if (!byId.has(c.questId)) return { ok: false, reason: "UNKNOWN_QUEST" };
    if (answers.has(c.questId)) return { ok: false, reason: "DUPLICATE_QUEST" };
    answers.set(c.questId, c.choice);
  }
  const keep: Q[] = [];
  const swap: Q[] = [];
  for (const q of quests) (answers.get(q.id) === "SWAP" ? swap : keep).push(q);
  return { ok: true, keep, swap };
}

/** Whether new day settings differ from the ones in effect. */
export function sameDaySettings(a: DaySettings, b: DaySettings): boolean {
  return a.timeZone === b.timeZone && a.bedtime === b.bedtime && a.wakeTime === b.wakeTime;
}
