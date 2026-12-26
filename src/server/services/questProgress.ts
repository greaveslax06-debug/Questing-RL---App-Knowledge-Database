import "server-only";
import type { DayPools } from "@/server/game/attributes";
import type { GameDate } from "@/server/game/gameDay";
import {
  isQuestStale,
  settleEditedQuests,
  settleQuests,
  type ActiveQuestInput,
  type ProgressLog,
  type QuestSettlement,
  type UndoneQuestOutcome,
} from "@/server/game/quests";
import { gameDateFromDb, gameDateToDb, passedOverDates } from "@/server/services/day";
import { openSlotKey, toQuestActivity } from "@/server/services/offers";
import type { Tx } from "@/server/services/tx";
import type { Prisma } from "@prisma/client";
import type { LoadPool } from "@/server/game/config";
import type { EffortPool, GameEvent } from "@/lib/types";

// Quest progress from logs (docs/QUEST_SYSTEM.md, Quest Progress and Rewards). Every log
// action recalculates the active quests from the logs, inside the same locked transaction
// as the log's own rewards. Planning and saving are split so the caller can add the quest
// XP to the log XP and check for a level change before anything is written.
//
// A log edit can also leave a completed quest short of its target, which undoes it
// (undoShortQuests).

const QUEST_INCLUDE = {
  objectives: {
    include: {
      activity: { include: { skill: { select: { name: true } } } },
      progress: { select: { logId: true, amountCounted: true } },
    },
  },
} satisfies Prisma.QuestInclude;

type QuestRow = Prisma.QuestGetPayload<{ include: typeof QUEST_INCLUDE }>;

/** Standard quests have exactly one objective. */
function toQuestInput(q: QuestRow): ActiveQuestInput {
  const objective = q.objectives[0];
  return {
    id: q.id,
    slotIndex: q.slotIndex,
    pickedAt: q.pickedAt,
    pickedOn: gameDateFromDb(q.pickedOn),
    xpReward: q.xpReward,
    objective: {
      id: objective.id,
      activity: toQuestActivity(objective.activity),
      targetAmount: objective.targetAmount,
    },
  };
}

/** Every log that could count toward one of these quests: those made since the first pick. */
async function logsSincePicks(tx: Tx, characterId: string, quests: readonly { pickedAt: Date }[]): Promise<ProgressLog[]> {
  if (quests.length === 0) return [];
  const earliestPick = quests.map((q) => q.pickedAt).reduce((a, b) => (b < a ? b : a));
  const logs = await tx.activityLog.findMany({
    where: { characterId, deletedAt: null, loggedAt: { gt: earliestPick } },
    include: { activity: { include: { skill: { select: { name: true } } } } },
  });
  return logs.map((l) => ({
    id: l.id,
    loggedAt: l.loggedAt,
    gameDate: gameDateFromDb(l.gameDate),
    missedDayEntry: l.missedDayEntry,
    amount: l.amount,
    activity: toQuestActivity(l.activity),
  }));
}

const storedProgress = (quests: readonly QuestRow[]): QuestPlan["stored"] =>
  new Map(
    quests.map((q) => [q.objectives[0].id, new Map(q.objectives[0].progress.map((p) => [p.logId, p.amountCounted]))]),
  );

export type QuestPlan = {
  settlement: QuestSettlement;
  effect: number;
  /** What's stored now, by objective: logId -> amount counted. */
  stored: Map<string, Map<string, number>>;
  /** Each active quest's activity name, for the events. */
  names: Map<string, string>;
};

/**
 * `day` is the load of the game date whose logs changed, and `effect` what the buffs active for
 * the log that was made or edited multiply by. Both set what a completed quest pays.
 */
export async function planQuestProgress(tx: Tx, characterId: string, day: DayPools, effect: number): Promise<QuestPlan> {
  const quests = await tx.quest.findMany({
    where: { characterId, kind: "STANDARD", status: "ACTIVE" },
    include: QUEST_INCLUDE,
  });
  const settlement = settleQuests({
    quests: quests.map(toQuestInput),
    logs: await logsSincePicks(tx, characterId, quests),
    day,
    effect,
  });
  const names = new Map(quests.map((q) => [q.id, q.objectives[0].activity.name]));
  return { settlement, effect, stored: storedProgress(quests), names };
}

export type UndoneQuest = { questId: string; activityName: string; xpTakenBack: number; outcome: UndoneQuestOutcome };

/**
 * After a log edit, undoes the completed quests it leaves short of their target
 * (docs/ACTIVITY_CATALOG.md, Log corrections): takes back what each one paid, dated to the day
 * it was paid on, and either puts the quest back in its slot, clearing the cards on show there,
 * or closes it. Run it before planQuestProgress, which then treats a returned quest like any
 * other active one. The caller takes the XP off the character.
 */
export async function undoShortQuests(
  tx: Tx,
  params: { characterId: string; logId: string; correctionId: string; now: Date },
): Promise<UndoneQuest[]> {
  const { characterId, logId, correctionId, now } = params;
  const quests = await tx.quest.findMany({
    where: { characterId, kind: "STANDARD", status: "COMPLETED", objectives: { some: { progress: { some: { logId } } } } },
    include: QUEST_INCLUDE,
  });
  if (quests.length === 0) return [];
  const active = await tx.quest.findMany({
    where: { characterId, kind: "STANDARD", status: "ACTIVE" },
    select: { slotIndex: true },
  });
  const { progress, undone } = settleEditedQuests({
    quests: quests.map(toQuestInput),
    logs: await logsSincePicks(tx, characterId, quests),
    activeSlots: active.map((q) => q.slotIndex),
  });
  const stored = storedProgress(quests);
  for (const p of progress) await saveProgress(tx, stored, p);

  const results: UndoneQuest[] = [];
  for (const { questId, outcome } of undone) {
    const quest = quests.find((q) => q.id === questId)!;
    const { slotIndex } = quest;
    if (outcome === "RETURNS") {
      await tx.questOffer.updateMany({
        where: { characterId, kind: "STANDARD", slotIndex, status: "OPEN" },
        data: { status: "CLOSED", openSlotKey: null, closedAt: now },
      });
    }
    await tx.quest.update({
      where: { id: questId },
      data:
        outcome === "RETURNS"
          ? { status: "ACTIVE", activeSlotKey: openSlotKey(characterId, slotIndex), completedAt: null }
          : { status: "UNDONE", completedAt: null, droppedAt: now },
    });
    // What it paid the last time it was completed. The unique (source, payout) lets each payout
    // be taken back once.
    const paid = await tx.xpLog.findFirstOrThrow({
      where: { characterId, sourceType: "QUEST", sourceId: questId },
      orderBy: { payout: "desc" },
    });
    await tx.xpLog.create({
      data: {
        characterId,
        sourceType: "QUEST_UNDONE",
        sourceId: questId,
        payout: paid.payout,
        amount: -paid.amount,
        gameDate: paid.gameDate,
      },
    });
    await tx.correctionUndo.create({ data: { correctionId, questId, xpTakenBack: paid.amount } });
    results.push({ questId, activityName: quest.objectives[0].activity.name, xpTakenBack: paid.amount, outcome });
  }
  return results;
}

/**
 * The active Standard quests that ask "Still on your path?" today. The dates are saved on the
 * quest, so the server's clock decides (docs/QUEST_SYSTEM.md, Server Rules).
 */
export async function staleQuestIds(
  db: Pick<Tx, "passedOverDate">,
  characterId: string,
  today: GameDate,
  quests: readonly { id: string; pickedOn: Date; lastProgressOn: Date | null; lastKeptOn: Date | null }[],
): Promise<Set<string>> {
  if (quests.length === 0) return new Set();
  const dated = quests.map((q) => ({
    id: q.id,
    pickedOn: gameDateFromDb(q.pickedOn),
    lastProgressOn: q.lastProgressOn && gameDateFromDb(q.lastProgressOn),
    lastKeptOn: q.lastKeptOn && gameDateFromDb(q.lastKeptOn),
  }));
  const firstPick = dated.map((q) => q.pickedOn).reduce((a, b) => (b < a ? b : a));
  const passedOver = await passedOverDates(db, characterId, firstPick, today);
  return new Set(dated.filter((q) => isQuestStale({ ...q, today, passedOver })).map((q) => q.id));
}

/**
 * What completed quests actually paid, by quest id. Diminishing returns can make it less
 * than the card's xpReward, so the XpLog entry is the record of it. One completed again after a
 * log edit undid it has an entry each time, and the latest is what it paid.
 */
export async function questXpPaid(
  db: Pick<Tx, "xpLog">,
  characterId: string,
  questIds: readonly string[],
): Promise<Map<string, number>> {
  const entries = await db.xpLog.findMany({
    where: { characterId, sourceType: "QUEST", sourceId: { in: [...questIds] } },
    orderBy: { payout: "asc" },
    select: { sourceId: true, amount: true },
  });
  return new Map(entries.map((e) => [e.sourceId, e.amount]));
}

/** The pool as the screens know it. The Recovery pool never lowers XP. */
export function effortPool(pool: LoadPool | null): EffortPool | null {
  return pool === "RECOVERY" ? null : pool;
}

function sameProgress(stored: Map<string, number> | undefined, next: { logId: string; amountCounted: number }[]) {
  if (!stored || stored.size !== next.length) return false;
  return next.every((c) => stored.get(c.logId) === c.amountCounted);
}

/** Saves a quest's progress rows and the date it last moved, when they changed. */
async function saveProgress(tx: Tx, stored: QuestPlan["stored"], p: QuestSettlement["progress"][number]) {
  if (sameProgress(stored.get(p.objectiveId), p.contributions)) return;
  await tx.questProgress.deleteMany({ where: { objectiveId: p.objectiveId } });
  await tx.quest.update({
    where: { id: p.questId },
    data: { lastProgressOn: p.lastProgressOn && gameDateToDb(p.lastProgressOn) },
  });
  if (p.contributions.length > 0) {
    await tx.questProgress.createMany({
      data: p.contributions.map((c) => ({ objectiveId: p.objectiveId, logId: c.logId, amountCounted: c.amountCounted })),
    });
  }
}

/**
 * Saves a planned settlement: progress rows, then each completed quest with its XP. The caller
 * adds `settlement.totalXp` to the character; the achievements the completions earn (Challenge
 * Accepted and the rest) come from services/achievements.ts. Every reward gets an XpLog entry,
 * whose unique source and payout number make a second payout fail.
 */
export async function applyQuestProgress(
  tx: Tx,
  params: { characterId: string; plan: QuestPlan; gameDate: Date; now: Date },
): Promise<GameEvent[]> {
  const { characterId, plan, gameDate, now } = params;
  const { settlement } = plan;

  for (const p of settlement.progress) await saveProgress(tx, plan.stored, p);

  const events: GameEvent[] = [];
  for (const done of settlement.completed) {
    await tx.quest.update({
      where: { id: done.questId },
      data: { status: "COMPLETED", activeSlotKey: null, completedAt: now },
    });
    // Each time an edit undid it, what it had paid was taken back, so it's paid again now.
    const payout = 1 + (await tx.correctionUndo.count({ where: { questId: done.questId } }));
    await tx.xpLog.create({
      data: {
        characterId,
        sourceType: "QUEST",
        sourceId: done.questId,
        payout,
        amount: done.xpPaid,
        effectMultiplier: plan.effect,
        gameDate,
      },
    });
    events.push({
      type: "QUEST_COMPLETED",
      questId: done.questId,
      activityName: plan.names.get(done.questId) ?? "Quest",
      xpPaid: done.xpPaid,
      reducedPool: effortPool(done.reducedPool),
    });
  }
  return events;
}
