import "server-only";
import type { DayPools } from "@/server/game/attributes";
import type { GameDate } from "@/server/game/gameDay";
import { isQuestStale, settleQuests, type QuestSettlement } from "@/server/game/quests";
import { gameDateFromDb, gameDateToDb, passedOverDates } from "@/server/services/day";
import { toQuestActivity } from "@/server/services/offers";
import type { Tx } from "@/server/services/tx";
import type { LoadPool } from "@/server/game/config";
import type { EffortPool, GameEvent } from "@/lib/types";

// Quest progress from logs (docs/QUEST_SYSTEM.md, Quest Progress and Rewards). Every log
// action recalculates the active quests from the logs, inside the same locked transaction
// as the log's own rewards. Planning and saving are split so the caller can add the quest
// XP to the log XP and check for a level change (or a level loss to confirm) before
// anything is written.

export type QuestPlan = {
  settlement: QuestSettlement;
  /** What's stored now, by objective: logId -> amount counted. */
  stored: Map<string, Map<string, number>>;
  /** Each active quest's activity name, for the events. */
  names: Map<string, string>;
};

/** `day` is the load of the game date whose logs changed, which sets what a completed quest pays. */
export async function planQuestProgress(tx: Tx, characterId: string, day: DayPools): Promise<QuestPlan> {
  const quests = await tx.quest.findMany({
    where: { characterId, kind: "STANDARD", status: "ACTIVE" },
    include: {
      objectives: {
        include: {
          activity: { include: { skill: { select: { name: true } } } },
          progress: { select: { logId: true, amountCounted: true } },
        },
      },
    },
  });

  const earliestPick = quests.reduce<Date | null>(
    (min, q) => (min === null || q.pickedAt < min ? q.pickedAt : min),
    null,
  );
  const logs =
    earliestPick === null
      ? []
      : await tx.activityLog.findMany({
          where: { characterId, deletedAt: null, loggedAt: { gt: earliestPick } },
          include: { activity: { include: { skill: { select: { name: true } } } } },
        });

  const settlement = settleQuests({
    quests: quests.map((q) => {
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
    }),
    logs: logs.map((l) => ({
      id: l.id,
      loggedAt: l.loggedAt,
      gameDate: gameDateFromDb(l.gameDate),
      missedDayEntry: l.missedDayEntry,
      amount: l.amount,
      activity: toQuestActivity(l.activity),
    })),
    day,
  });

  const stored = new Map(
    quests.map((q) => [
      q.objectives[0].id,
      new Map(q.objectives[0].progress.map((p) => [p.logId, p.amountCounted])),
    ]),
  );
  const names = new Map(quests.map((q) => [q.id, q.objectives[0].activity.name]));
  return { settlement, stored, names };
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
 * than the card's xpReward, so the XpLog entry is the record of it.
 */
export async function questXpPaid(
  db: Pick<Tx, "xpLog">,
  characterId: string,
  questIds: readonly string[],
): Promise<Map<string, number>> {
  const entries = await db.xpLog.findMany({
    where: { characterId, sourceType: "QUEST", sourceId: { in: [...questIds] } },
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

/**
 * Saves a planned settlement: progress rows, then each completed quest with its XP and
 * locked logs. The caller adds `settlement.totalXp` to the character; the achievements
 * the completions earn (Challenge Accepted and the rest) come from services/achievements.ts. Every reward gets an XpLog entry,
 * whose unique source makes a second payout fail.
 */
export async function applyQuestProgress(
  tx: Tx,
  params: { characterId: string; plan: QuestPlan; gameDate: Date; now: Date },
): Promise<GameEvent[]> {
  const { characterId, plan, gameDate, now } = params;
  const { settlement } = plan;

  for (const p of settlement.progress) {
    if (sameProgress(plan.stored.get(p.objectiveId), p.contributions)) continue;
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

  const events: GameEvent[] = [];
  for (const done of settlement.completed) {
    await tx.quest.update({
      where: { id: done.questId },
      data: { status: "COMPLETED", activeSlotKey: null, completedAt: now },
    });
    // Logs behind a completed quest can't be changed: its reward has been given.
    await tx.activityLog.updateMany({
      where: { id: { in: done.lockedLogIds }, characterId, lockedAt: null },
      data: { lockedAt: now },
    });
    await tx.xpLog.create({
      data: { characterId, sourceType: "QUEST", sourceId: done.questId, amount: done.xpPaid, gameDate },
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
