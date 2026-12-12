// The new-day choice (docs/QUEST_SYSTEM.md, Running a Quest; docs/DAYS_AND_TIME_ZONES.md,
// What Happens at the Day Change). At the first visit after a new game day's late-night
// window closes (3:00 AM), the player keeps or swaps each unfinished Standard quest. It's
// worked out on the next request; no timed job is needed. Quests can only be swapped here,
// once per game day.

import type { DayState, GameDate } from "./gameDay";

/** `pickedOn` is the game date the quest was picked on. */
export type NewDayQuest = { id: string; slotIndex: number; pickedOn: GameDate };

export type NewDayChoice = "KEEP" | "SWAP";

/**
 * The quests in today's new-day choice, by slot: every active quest picked on an earlier
 * game date, unless the choice was already made today. Empty means no choice is waiting.
 * During the late-night window it waits: a log can still count for the day that just
 * ended, and finish one of its quests. A quest picked today isn't part of it: it hasn't
 * been left unfinished yet.
 */
export function newDayChoiceQuests<Q extends NewDayQuest>(params: {
  day: DayState;
  lastChoiceGameDate: GameDate | null;
  activeQuests: readonly Q[];
}): Q[] {
  const { gameDate, lateNightDate } = params.day;
  if (lateNightDate !== null) return [];
  if (params.lastChoiceGameDate !== null && params.lastChoiceGameDate >= gameDate) return [];
  return params.activeQuests
    .filter((q) => q.pickedOn < gameDate)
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
