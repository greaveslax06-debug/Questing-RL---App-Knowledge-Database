// Settling quests after a log action: how far the active ones are, which ones complete and what
// they pay, and what a log edit does to completed ones (docs/QUEST_SYSTEM.md, Quest Progress,
// Running a Quest and Rewards). Standard and Elite quests together. Which logs count toward each
// kind is in quests.ts and elite.ts.

import { poolOf, questMultiplier, type DayPools } from "./attributes";
import type { LoadPool, QuestRarity } from "./config";
import { eliteQuestProgress, nextEliteCardsOn, type EliteObjective } from "./elite";
import type { GameDate } from "./gameDay";
import {
  logCountsToward,
  logsSincePick,
  objectiveProgress,
  questXp,
  type ObjectiveProgress,
  type ProgressLog,
  type QuestActivity,
} from "./quests";

/** A quest slot. Standard and Elite slots are numbered apart, each from 0. */
export type QuestSlot = { kind: "STANDARD" | "ELITE"; slotIndex: number };

export const sameSlot = (a: QuestSlot, b: QuestSlot) => a.kind === b.kind && a.slotIndex === b.slotIndex;

type PickedQuest = {
  id: string;
  slotIndex: number;
  pickedAt: Date;
  pickedOn: GameDate;
  /** What the card showed. The rarity multiplies it when it's paid. */
  xpReward: number;
  rarity: QuestRarity;
};

export type StandardQuestInput = PickedQuest & {
  kind: "STANDARD";
  /** Standard quests have exactly one objective. */
  objective: { id: string; activity: QuestActivity; targetAmount: number };
};

export type EliteQuestInput = PickedQuest & {
  kind: "ELITE";
  /** The last game date it runs through. */
  endsOn: GameDate;
  /** One as it's dealt. An upgrade adds more. */
  objectives: readonly (EliteObjective & { id: string })[];
};

export type QuestInput = StandardQuestInput | EliteQuestInput;

/** New progress for one objective (replaces what was stored). */
export type ObjectiveUpdate = {
  questId: string;
  objectiveId: string;
  contributions: ObjectiveProgress["contributions"];
  /** The amount reached, or the sessions done. */
  progress: number;
  /** The latest game date a log moved the quest on, or null. Decides when it goes stale (isQuestStale). */
  lastProgressOn: GameDate | null;
};

export type QuestSettlement = {
  /** Every objective of every active quest. */
  progress: ObjectiveUpdate[];
  /** Quests whose targets are all reached now. */
  completed: (QuestSlot & {
    questId: string;
    /** The card's XP times its rarity, after diminishing returns and buffs. */
    xpPaid: number;
    /** What each left of it. Diminishing returns are settled now; the buffs can still change. */
    poolMultiplier: number;
    effect: number;
    /** The log that reached the last target, in the order things were done, and the day it counts for. */
    finishedBy: string;
    finishedOn: GameDate;
    /** The game date an Elite quest's slot gets new cards. Null for a Standard one, dealt at once. */
    nextCardsOn: GameDate | null;
    /** The pool whose load lowered it, or null when it paid in full. */
    reducedPool: LoadPool | null;
  })[];
  /**
   * Quest XP. Achievements the completions earn (Challenge Accepted and the rest) come from
   * game/achievements.ts and are added with it before the level-up check.
   */
  totalXp: number;
};

/**
 * Recalculates every active quest from the character's logs (pass the non-deleted ones)
 * and works out which quests complete and what they pay. One log can count toward
 * several quests. A quest that completes is paid by the log that finished it: the buffs active
 * when it was done and, for a Standard quest, how full its pool is on that log's day, leaving out
 * the quest's own logs. Elite quests pay in full (TC-QUEST-033).
 */
export function settleQuests(params: {
  quests: readonly QuestInput[];
  logs: readonly ProgressLog[];
  poolsOn: (gameDate: GameDate) => DayPools;
  /** What the buffs active when a log was done multiply quest XP by. */
  effectFor?: (logId: string) => number;
}): QuestSettlement {
  const progress: ObjectiveUpdate[] = [];
  const completed: QuestSettlement["completed"] = [];

  for (const quest of [...params.quests].sort(bySlot)) {
    const state = questState(quest, params.logs);
    progress.push(...state.updates);
    if (!state.finisher) continue;
    const { id: finishedBy, gameDate: finishedOn } = state.finisher;
    const effect = params.effectFor?.(finishedBy) ?? 1;
    const poolMultiplier = quest.kind === "ELITE" ? 1 : poolShare(quest, state.counted, params.poolsOn(finishedOn));
    const pay = { type: quest.kind, baseXp: quest.xpReward, rarity: quest.rarity, poolMultiplier };
    completed.push({
      questId: quest.id,
      kind: quest.kind,
      slotIndex: quest.slotIndex,
      xpPaid: questXp({ ...pay, effect }),
      poolMultiplier,
      effect,
      finishedBy,
      finishedOn,
      nextCardsOn: nextCardsOn(quest.kind, finishedOn),
      reducedPool:
        quest.kind === "STANDARD" && questXp(pay) < questXp({ ...pay, poolMultiplier: 1 })
          ? poolOf(quest.objective.activity.attribute)
          : null,
    });
  }

  return { progress, completed, totalXp: completed.reduce((sum, q) => sum + q.xpPaid, 0) };
}

/** Standard slots first, each kind in slot order. */
function bySlot(a: QuestSlot, b: QuestSlot): number {
  return Number(a.kind === "ELITE") - Number(b.kind === "ELITE") || a.slotIndex - b.slotIndex;
}

function poolShare(quest: StandardQuestInput, questLogIds: ReadonlySet<string>, day: DayPools): number {
  const { attribute } = quest.objective.activity;
  return questMultiplier({ attribute, dayLogs: day.logs, questLogIds, optimal: day.optimal });
}

function nextCardsOn(kind: QuestInput["kind"], endedOn: GameDate): GameDate | null {
  return kind === "ELITE" ? nextEliteCardsOn({ outcome: "COMPLETED", endedOn }) : null;
}

/** How far a quest is, the logs that count toward it and, once it's complete, the one that finished it. */
function questState(quest: QuestInput, logs: readonly ProgressLog[]) {
  const { objectives, complete, counting } = questObjectives(quest, logs);
  const counted = new Set(objectives.flatMap((o) => o.contributions.map((c) => c.logId)));
  const inOrder = logsSincePick(logs, quest).filter((l) => counted.has(l.id));
  const lastProgressOn = inOrder.map((l) => l.gameDate).sort().at(-1) ?? null;
  return {
    updates: objectives.map(
      ({ id, contributions, progress }): ObjectiveUpdate => ({
        questId: quest.id,
        objectiveId: id,
        contributions,
        progress,
        lastProgressOn,
      }),
    ),
    counted,
    counting,
    finisher: complete ? inOrder[inOrder.length - 1] : null,
  };
}

/** `counting` holds every log that counts, even ones past the target. */
function questObjectives(
  quest: QuestInput,
  logs: readonly ProgressLog[],
): { objectives: (ObjectiveProgress & { id: string })[]; complete: boolean; counting: ReadonlySet<string> } {
  if (quest.kind === "ELITE") {
    const { objectives, complete } = eliteQuestProgress({ ...quest, logs });
    return {
      objectives: objectives.map((o, i) => ({ ...o, id: quest.objectives[i].id })),
      complete,
      counting: new Set(objectives.flatMap((o) => o.countingLogIds)),
    };
  }
  const { id, activity, targetAmount } = quest.objective;
  const result = objectiveProgress({ ...quest, objective: activity, targetAmount, logs });
  const qualifying = logsSincePick(logs, quest).filter((l) => logCountsToward(activity, l.activity));
  return { objectives: [{ ...result, id }], complete: result.complete, counting: new Set(qualifying.map((l) => l.id)) };
}

/**
 * What becomes of a completed quest that an edit undid. It returns to its slot, active, unless a
 * new quest has been picked there (SLOT_TAKEN): then it's closed. A quest for the same activity
 * in another slot doesn't stop it, and a log then counts toward both (decided 12/24/2026). An
 * Elite quest whose time is up ends instead (TIME_UP), and its slot gets new cards.
 */
export type UndoneQuestOutcome = "RETURNS" | "SLOT_TAKEN" | "TIME_UP";

/**
 * Checks completed quests again after one of the logs that counted toward them was edited or
 * deleted (docs/ACTIVITY_CATALOG.md, Log corrections). A quest that still reaches its target,
 * from anything done since it was picked, stays completed. One left short is undone. Pass the
 * non-deleted logs. When two undone quests held the same slot, the one picked last gets it.
 *
 * `stillComplete` names the log each quest is now paid by. It stays the one that finished it,
 * so a raised amount changes nothing, unless that log no longer counts or the edit changed when
 * something was done. An Elite slot's wait follows that log's day.
 */
export function settleEditedQuests(params: {
  quests: readonly (QuestInput & { finishedBy: string | null })[];
  logs: readonly ProgressLog[];
  /** The slots that hold an active quest. */
  activeSlots: readonly QuestSlot[];
  /** The edit changed when the log was done. */
  timeChanged: boolean;
  /** Whether an Elite quest that runs through a date is out of time (isEliteTimeUp). */
  isTimeUp: (endsOn: GameDate) => boolean;
}): {
  progress: ObjectiveUpdate[];
  undone: { questId: string; outcome: UndoneQuestOutcome }[];
  stillComplete: { questId: string; finishedBy: string; nextCardsOn: GameDate | null }[];
} {
  const taken: QuestSlot[] = [...params.activeSlots];
  const progress: ObjectiveUpdate[] = [];
  const undone: { questId: string; outcome: UndoneQuestOutcome }[] = [];
  const stillComplete: { questId: string; finishedBy: string; nextCardsOn: GameDate | null }[] = [];
  for (const quest of [...params.quests].sort((a, b) => b.pickedAt.getTime() - a.pickedAt.getTime())) {
    const { updates, counting, finisher } = questState(quest, params.logs);
    progress.push(...updates);
    if (finisher) {
      const kept = params.timeChanged
        ? undefined
        : params.logs.find((l) => l.id === quest.finishedBy && counting.has(l.id));
      const { id: finishedBy, gameDate } = kept ?? finisher;
      stillComplete.push({ questId: quest.id, finishedBy, nextCardsOn: nextCardsOn(quest.kind, gameDate) });
      continue;
    }
    if (quest.kind === "ELITE" && params.isTimeUp(quest.endsOn)) {
      undone.push({ questId: quest.id, outcome: "TIME_UP" });
      continue;
    }
    undone.push({ questId: quest.id, outcome: taken.some((slot) => sameSlot(slot, quest)) ? "SLOT_TAKEN" : "RETURNS" });
    taken.push({ kind: quest.kind, slotIndex: quest.slotIndex });
  }
  return { progress, undone, stillComplete };
}
