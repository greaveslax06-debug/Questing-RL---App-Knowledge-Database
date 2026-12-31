import "server-only";
import type { DayPools } from "@/server/game/attributes";
import type { GameDate } from "@/server/game/gameDay";
import { eliteQuestProgress, isEliteTimeUp, type EliteObjectiveProgress } from "@/server/game/elite";
import { isQuestStale, questXp, type ProgressLog } from "@/server/game/quests";
import {
  settleEditedQuests,
  settleQuests,
  type EliteQuestInput,
  type ObjectiveUpdate,
  type QuestInput,
  type QuestSettlement,
  type UndoneQuestOutcome,
} from "@/server/game/settle";
import {
  DAY_CLOCK_SELECT,
  dayClock,
  gameDateFromDb,
  gameDateToDb,
  passedOverDates,
  pastDays,
} from "@/server/services/day";
import { OBJECTIVE_ORDER, openSlotKey, toQuestActivity } from "@/server/services/offers";
import type { Tx } from "@/server/services/tx";
import type { Prisma } from "@prisma/client";
import type { LoadPool, QuestRarity } from "@/server/game/config";
import { shownActivity } from "@/lib/format";
import type { EffortPool, GameEvent } from "@/lib/types";

// Quest progress from logs (docs/QUEST_SYSTEM.md, Quest Progress and Rewards). Every log
// action recalculates the active quests from the logs, inside the same locked transaction
// as the log's own rewards. A quest whose upgrade hasn't been answered hasn't started, so it's
// left out everywhere here. Planning and saving are split so the caller can add the quest
// XP to the log XP and check for a level change before anything is written.
//
// A log edit can also leave a completed quest short of its target, which undoes it
// (undoShortQuests). A change to the buffs a completed quest was paid with changes what it
// paid (repayQuests). An Elite quest ends when its time is up (expireEliteQuests).

export const QUEST_INCLUDE = {
  objectives: {
    orderBy: OBJECTIVE_ORDER,
    include: {
      activity: { include: { skill: { select: { name: true } } } },
      progress: { select: { logId: true, amountCounted: true } },
    },
  },
} satisfies Prisma.QuestInclude;

type QuestRow = Prisma.QuestGetPayload<{ include: typeof QUEST_INCLUDE }>;

type ObjectiveRow = Omit<QuestRow["objectives"][number], "progress">;
type PickedQuestRow = Omit<QuestRow, "objectives"> & { objectives: readonly ObjectiveRow[] };

function toQuestInput(q: PickedQuestRow): QuestInput {
  if (q.kind === "ELITE") return toEliteInput(q);
  // Standard quests have exactly one objective.
  const { id, activity, targetAmount } = q.objectives[0];
  return { ...pickedQuest(q), kind: "STANDARD", objective: { id, activity: toQuestActivity(activity), targetAmount } };
}

function toEliteInput(q: PickedQuestRow): EliteQuestInput {
  if (q.endsOn === null) throw new Error(`Elite quest ${q.id} has no end date`);
  return {
    ...pickedQuest(q),
    kind: "ELITE",
    endsOn: gameDateFromDb(q.endsOn),
    objectives: q.objectives.map((o) => ({
      id: o.id,
      activity: toQuestActivity(o.activity),
      amount: o.targetAmount,
      target: o.sessions === null ? { kind: "PROJECT" } : { kind: "SESSIONS", sessions: o.sessions },
    })),
  };
}

const pickedQuest = (q: PickedQuestRow) => ({
  id: q.id,
  slotIndex: q.slotIndex,
  pickedAt: q.pickedAt,
  pickedOn: gameDateFromDb(q.pickedOn),
  xpReward: q.xpReward,
  rarity: q.rarity,
});

/** Every log that could count toward one of these quests: those done since the first pick. */
async function logsSincePicks(
  db: Pick<Tx, "activityLog">,
  characterId: string,
  quests: readonly { pickedAt: Date }[],
): Promise<ProgressLog[]> {
  if (quests.length === 0) return [];
  const earliestPick = quests.map((q) => q.pickedAt).reduce((a, b) => (b < a ? b : a));
  const logs = await db.activityLog.findMany({
    where: { characterId, deletedAt: null, doneAt: { gt: earliestPick } },
    orderBy: [{ doneAt: "asc" }, { loggedAt: "asc" }, { id: "asc" }],
    include: { activity: { include: { skill: { select: { name: true } } } } },
  });
  return logs.map((l) => ({
    id: l.id,
    doneAt: l.doneAt,
    gameDate: gameDateFromDb(l.gameDate),
    missedDayEntry: l.missedDayEntry,
    amount: l.amount,
    activity: toQuestActivity(l.activity),
  }));
}

const storedProgress = (quests: readonly QuestRow[]): QuestPlan["stored"] =>
  new Map(
    quests.flatMap((q) => q.objectives).map((o) => [o.id, new Map(o.progress.map((p) => [p.logId, p.amountCounted]))]),
  );

type QuestCompleted = Extract<GameEvent, { type: "QUEST_COMPLETED" }>;
/** Its bars need the whole action's XP, so they're added once that's known (services/questGains.ts). */
export type QuestCompletion = Omit<QuestCompleted, "gains">;

export type QuestPlan = {
  settlement: QuestSettlement;
  /** What's stored now, by objective: logId -> amount counted. */
  stored: Map<string, Map<string, number>>;
  /** What each active quest asked for, its own activity first, for the events. */
  about: Map<string, Pick<QuestCompleted, "activityName" | "targetAmount" | "unit" | "sessions" | "related" | "rarity">>;
};

/** What a completed quest is paid by, on the days an action can have changed. */
export type QuestPay = {
  poolsOn: (gameDate: GameDate) => DayPools;
  /** What the buffs active when a log was done multiply quest XP by, or null for a log of another day. */
  effectFor: (logId: string) => number | null;
};

export async function planQuestProgress(tx: Tx, characterId: string, pay: QuestPay): Promise<QuestPlan> {
  const quests = await tx.quest.findMany({
    where: { characterId, status: "ACTIVE", upgradeOffer: null },
    include: QUEST_INCLUDE,
  });
  const settlement = settleQuests({
    quests: quests.map(toQuestInput),
    logs: await logsSincePicks(tx, characterId, quests),
    poolsOn: pay.poolsOn,
    effectFor: (logId) => pay.effectFor(logId) ?? 1,
  });
  const about = new Map(
    quests.map((q) => {
      const [{ activityName, unit }, ...related] = q.objectives.map((o) => shownActivity(o.activity));
      const { targetAmount, sessions } = q.objectives[0];
      return [q.id, { activityName, targetAmount, unit, sessions, related: related.map((r) => r.activityName), rarity: q.rarity }];
    }),
  );
  return { settlement, stored: storedProgress(quests), about };
}

/** How far each active Elite quest that has started is on its objectives, for the quest log. */
export async function eliteQuestStates(
  db: Pick<Tx, "activityLog">,
  characterId: string,
  quests: readonly PickedQuestRow[],
): Promise<Map<string, EliteObjectiveProgress[]>> {
  const logs = await logsSincePicks(db, characterId, quests);
  return new Map(quests.map((q) => [q.id, eliteQuestProgress({ ...toEliteInput(q), logs }).objectives]));
}

/**
 * Ends the active Elite quests whose time is up: their last day has closed, at 3:00 AM
 * (docs/QUEST_SYSTEM.md, Elite quest timer). One whose last day was yesterday waits until midnight
 * for what the player adds to the days it ran. Nothing is lost but the quest, and its slot is free
 * for new cards. The caller holds the character's lock. Returns how many ended.
 */
export async function expireEliteQuests(tx: Tx, characterId: string, now: Date): Promise<number> {
  const isTimeUp = await eliteTimeCheck(tx, characterId, now);
  const active = await tx.quest.findMany({
    where: { characterId, kind: "ELITE", status: "ACTIVE" }, // No end date until its upgrade is answered.
    select: { id: true, endsOn: true },
  });
  const ended = active
    .filter((q) => q.endsOn && isTimeUp(gameDateFromDb(q.endsOn)))
    .map((q) => q.id);
  if (ended.length === 0) return 0;
  await tx.quest.updateMany({
    where: { id: { in: ended } },
    data: { status: "EXPIRED", activeSlotKey: null, droppedAt: now },
  });
  return ended.length;
}

/** Says whether an Elite quest that runs through a date is out of time now. */
async function eliteTimeCheck(tx: Tx, characterId: string, now: Date): Promise<(endsOn: GameDate) => boolean> {
  const clock = dayClock(await tx.character.findUniqueOrThrow({ where: { id: characterId }, select: DAY_CLOCK_SELECT }));
  const { yesterday } = await pastDays(tx, characterId, now);
  return (endsOn) => isEliteTimeUp(endsOn, now, clock, yesterday);
}

export type UndoneQuest = { questId: string; activityName: string; xpTakenBack: number; outcome: UndoneQuestOutcome };

/**
 * After a log edit, undoes the completed quests it leaves short of their target
 * (docs/ACTIVITY_CATALOG.md, Log corrections): takes back what each one paid, dated to the day
 * it was paid on, and either puts the quest back in its slot, clearing the cards on show there,
 * closes it, or ends it when it's an Elite quest whose time is up. Run it before planQuestProgress, which then treats a returned quest like any
 * other active one. The caller takes the XP off the character.
 */
export async function undoShortQuests(
  tx: Tx,
  params: { characterId: string; logId: string; correctionId: string; timeChanged: boolean; now: Date },
): Promise<UndoneQuest[]> {
  const { characterId, logId, correctionId, timeChanged, now } = params;
  const quests = await tx.quest.findMany({
    where: {
      characterId,
      status: "COMPLETED",
      OR: [{ objectives: { some: { progress: { some: { logId } } } } }, { finishedById: logId }],
    },
    include: QUEST_INCLUDE,
  });
  if (quests.length === 0) return [];
  const activeSlots = await tx.quest.findMany({
    where: { characterId, status: "ACTIVE" },
    select: { kind: true, slotIndex: true },
  });
  const { progress, undone, stillComplete } = settleEditedQuests({
    quests: quests.map((q) => ({ ...toQuestInput(q), finishedBy: q.finishedById })),
    logs: await logsSincePicks(tx, characterId, quests),
    activeSlots,
    timeChanged,
    isTimeUp: await eliteTimeCheck(tx, characterId, now),
  });
  const stored = storedProgress(quests);
  for (const p of progress) await saveProgress(tx, stored, p);
  for (const { questId, finishedBy, nextCardsOn } of stillComplete) {
    if (quests.find((q) => q.id === questId)!.finishedById === finishedBy) continue;
    await tx.quest.update({
      where: { id: questId },
      data: { finishedById: finishedBy, nextCardsOn: nextCardsOn && gameDateToDb(nextCardsOn) },
    });
  }

  const results: UndoneQuest[] = [];
  for (const { questId, outcome: settled } of undone) {
    const quest = quests.find((q) => q.id === questId)!;
    const { kind, slotIndex } = quest;
    // A quest for the player's own activity has nothing to return to once that's been deleted, or
    // changed into something it can't be a quest for (services/ownActivities.ts). It closes instead.
    const { ownActivityId, active } = quest.objectives[0].activity;
    const outcome = settled === "RETURNS" && ownActivityId !== null && !active ? "SLOT_TAKEN" : settled;
    if (outcome === "RETURNS") {
      await tx.questOffer.updateMany({
        where: { characterId, kind, slotIndex, status: "OPEN" },
        data: { status: "CLOSED", openSlotKey: null, closedAt: now },
      });
    }
    // An Elite slot's wait goes with nextCardsOn, and the quest keeps its last day.
    const unpaid = { completedAt: null, finishedById: null, poolMultiplier: null, nextCardsOn: null };
    await tx.quest.update({
      where: { id: questId },
      data:
        outcome === "RETURNS"
          ? { ...unpaid, status: "ACTIVE", activeSlotKey: openSlotKey(characterId, quest) }
          : { ...unpaid, status: outcome === "TIME_UP" ? "EXPIRED" : "UNDONE", droppedAt: now },
    });
    // The unique (source, payout) lets each payout be taken back once.
    const paid = await latestPayout(tx, characterId, questId);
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
    results.push({ questId, activityName: shownActivity(quest.objectives[0].activity).activityName, xpTakenBack: paid.amount, outcome });
  }
  return results;
}

/** What a quest paid the last time it was completed. */
const latestPayout = (tx: Tx, characterId: string, questId: string) =>
  tx.xpLog.findFirstOrThrow({
    where: { characterId, sourceType: "QUEST", sourceId: questId },
    orderBy: { payout: "desc" },
  });

export type RepaidQuest = { questId: string; activityName: string; from: number; to: number };

/**
 * Works out again what completed quests paid, when the buffs active as the log that finished
 * them was done have changed (docs/BUFFS_DEBUFFS.md, Edited logs). Diminishing returns stay as
 * they were at completion. The quest's own XP entry is corrected, so it still pays once. Run it
 * after undoShortQuests and before new completions are saved. The caller adds the difference to
 * the character. `neverLower`: a new log never lowers what a quest paid.
 */
export async function repayQuests(
  tx: Tx,
  params: { characterId: string; dates: readonly GameDate[]; pay: QuestPay; neverLower: boolean },
): Promise<RepaidQuest[]> {
  const { characterId, dates, pay, neverLower } = params;
  const quests = await tx.quest.findMany({
    where: {
      characterId,
      status: "COMPLETED",
      poolMultiplier: { not: null },
      finishedBy: { gameDate: { in: dates.map(gameDateToDb) }, deletedAt: null },
    },
    orderBy: [{ kind: "asc" }, { slotIndex: "asc" }],
    include: { objectives: { orderBy: OBJECTIVE_ORDER, select: { activity: { select: { name: true, unit: true, versionsDifferBy: true } } } } },
  });
  const repaid: RepaidQuest[] = [];
  for (const quest of quests) {
    const effect = quest.finishedById && pay.effectFor(quest.finishedById);
    if (!effect || quest.poolMultiplier === null) continue;
    const paid = await latestPayout(tx, characterId, quest.id);
    if (effect === paid.effectMultiplier || (neverLower && effect < paid.effectMultiplier)) continue;
    const to = questXp({
      type: quest.kind,
      baseXp: quest.xpReward,
      rarity: quest.rarity,
      poolMultiplier: quest.poolMultiplier,
      effect,
    });
    await tx.xpLog.update({ where: { id: paid.id }, data: { amount: to, effectMultiplier: effect } });
    if (to !== paid.amount) {
      repaid.push({ questId: quest.id, activityName: shownActivity(quest.objectives[0].activity).activityName, from: paid.amount, to });
    }
  }
  return repaid;
}

/**
 * The active quests that ask "Still on your path?" today. Elite quests never do, and neither does
 * one still waiting for its upgrade to be answered. The dates are saved on the quest, so the server's clock decides (docs/QUEST_SYSTEM.md, Server Rules).
 */
export async function staleQuestIds(
  db: Pick<Tx, "passedOverDate">,
  characterId: string,
  today: GameDate,
  quests: readonly {
    id: string;
    kind: QuestInput["kind"];
    rarity: QuestRarity;
    upgradeOffer: QuestRarity | null;
    pickedOn: Date;
    lastProgressOn: Date | null;
    lastKeptOn: Date | null;
  }[],
): Promise<Set<string>> {
  const standard = quests.filter((q) => q.kind === "STANDARD" && q.upgradeOffer === null);
  if (standard.length === 0) return new Set();
  const dated = standard.map((q) => ({
    id: q.id,
    rarity: q.rarity,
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
 * than the card's XP and rarity give, so the XpLog entry is the record of it. One completed again after a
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
async function saveProgress(tx: Tx, stored: QuestPlan["stored"], p: ObjectiveUpdate) {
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
  params: { characterId: string; plan: QuestPlan; now: Date },
): Promise<QuestCompletion[]> {
  const { characterId, plan, now } = params;
  const { settlement } = plan;

  for (const p of settlement.progress) await saveProgress(tx, plan.stored, p);

  const events: QuestCompletion[] = [];
  for (const done of settlement.completed) {
    await tx.quest.update({
      where: { id: done.questId },
      data: {
        status: "COMPLETED",
        activeSlotKey: null,
        completedAt: now,
        finishedById: done.finishedBy,
        poolMultiplier: done.poolMultiplier,
        nextCardsOn: done.nextCardsOn && gameDateToDb(done.nextCardsOn),
      },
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
        effectMultiplier: done.effect,
        gameDate: gameDateToDb(done.finishedOn),
      },
    });
    events.push({
      type: "QUEST_COMPLETED",
      questId: done.questId,
      kind: done.kind,
      ...plan.about.get(done.questId)!,
      finishedBy: done.finishedBy,
      xpPaid: done.xpPaid,
      reducedPool: effortPool(done.reducedPool),
    });
  }
  return events;
}
