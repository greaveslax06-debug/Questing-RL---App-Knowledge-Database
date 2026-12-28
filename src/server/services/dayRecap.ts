import "server-only";
import { prisma } from "@/server/db";
import {
  achievementsEarnedOn,
  daySummary,
  questsMovedForward,
  standingRewards,
  type RecapQuest,
} from "@/server/game/endDay";
import type { GameDate } from "@/server/game/gameDay";
import { earnedOnDay } from "@/server/services/effects";
import { gameDateFromDb, gameDateToDb } from "@/server/services/day";
import { loadFocusResults } from "@/server/services/focus";
import { OBJECTIVE_ORDER } from "@/server/services/offers";
import { shownActivity } from "@/lib/format";
import type { DayRecapView } from "@/lib/types";

// The day recap (docs/LOGOUT_RITUAL.md, MVP: End the Day): what a day has added up to so
// far. Read-only. The activities logged come with the day's logs (services/logs.ts).

/** What each log added, or for an objective counted in sessions, 1 for each day that made one. */
function recapContributions(objective: {
  sessions: number | null;
  progress: readonly { amountCounted: number; log: { gameDate: Date } }[];
}): RecapQuest["contributions"] {
  const counted = objective.progress.map((p) => ({
    gameDate: gameDateFromDb(p.log.gameDate),
    amountCounted: p.amountCounted,
  }));
  if (objective.sessions === null) return counted;
  return [...new Set(counted.map((c) => c.gameDate))].map((gameDate) => ({ gameDate, amountCounted: 1 }));
}

/** One recap per date, in the order given. */
export async function loadDayRecaps(characterId: string, dates: readonly GameDate[]): Promise<DayRecapView[]> {
  const dbDates = dates.map(gameDateToDb);
  const entries = await prisma.xpLog.findMany({
    where: { characterId, gameDate: { in: dbDates } },
    orderBy: { createdAt: "asc" },
    select: { sourceType: true, sourceId: true, payout: true, amount: true, gameDate: true },
  });
  const questRewards = standingRewards(entries, "QUEST");
  const completedIds = questRewards.map((e) => e.sourceId);

  const [quests, unlocks, logs, effects] = await Promise.all([
    prisma.quest.findMany({
      where: {
        characterId,
        status: { notIn: ["DROPPED", "SWAPPED", "UNDONE", "EXPIRED"] }, // Their progress is lost.
        OR: [
          { id: { in: completedIds } },
          { objectives: { some: { progress: { some: { log: { gameDate: { in: dbDates } } } } } } },
        ],
      },
      orderBy: [{ kind: "asc" }, { slotIndex: "asc" }],
      select: {
        id: true,
        completedAt: true,
        objectives: {
          orderBy: OBJECTIVE_ORDER,
          select: {
            id: true,
            targetAmount: true,
            sessions: true,
            activity: { select: { name: true, unit: true, versionsDifferBy: true } },
            progress: { select: { amountCounted: true, log: { select: { gameDate: true } } } },
          },
        },
      },
    }),
    prisma.characterAchievement.findMany({
      where: { characterId },
      orderBy: { unlockedAt: "asc" },
      select: { id: true, unlockedAt: true, achievement: { select: { code: true, title: true, xpReward: true, sortOrder: true } } },
    }),
    // Deleted logs too: one can have earned a level achievement before it was deleted.
    prisma.activityLog.findMany({
      where: { characterId, gameDate: { in: dbDates } },
      select: { gameDate: true, loggedAt: true },
    }),
    Promise.all(dates.map((date) => earnedOnDay(prisma, characterId, date))),
  ]);

  // What each quest paid, which diminishing returns can make less than its card said.
  const paidByQuest = new Map(questRewards.map((e) => [e.sourceId, e.amount]));
  const questById = new Map(quests.map((q) => [q.id, q]));
  // An upgraded Elite quest asks for several things, and each one moves on its own.
  const objectives = quests.flatMap((quest) => quest.objectives.map((o, i) => ({ ...o, quest, isOwn: i === 0 })));
  const objectiveById = new Map(objectives.map((o) => [o.id, o]));
  const recapObjectives = objectives.map((o) => ({ id: o.id, contributions: recapContributions(o) }));
  const earned = unlocks
    .map((u) => ({ id: u.id, unlockedAt: u.unlockedAt, ...u.achievement }))
    .sort((a, b) => a.unlockedAt.getTime() - b.unlockedAt.getTime() || a.sortOrder - b.sortOrder);

  const focus = await loadFocusResults(characterId, dates);

  return dates.map((gameDate, i) => {
    const { xpEarned, questIds, unlockIds } = daySummary(entries.filter((e) => gameDateFromDb(e.gameDate) === gameDate));
    const completed = questIds.flatMap((id) => questById.get(id) ?? []);
    return {
      xpEarned,
      effects: effects[i],
      focus: focus[i],
      questsCompleted: completed.map((q) => ({
        id: q.id,
        activityName: shownActivity(q.objectives[0].activity).activityName,
        related: q.objectives.slice(1).map((o) => shownActivity(o.activity).activityName),
        xpPaid: paidByQuest.get(q.id) ?? 0,
      })),
      questsMoved: questsMovedForward(recapObjectives, {
        gameDate,
        completedIds: completed.flatMap((q) => q.objectives.map((o) => o.id)),
      }).map((moved) => {
        const { activity, sessions, targetAmount, quest, isOwn } = objectiveById.get(moved.id)!;
        return {
          ...moved,
          ...shownActivity(activity),
          partOf: isOwn ? null : shownActivity(quest.objectives[0].activity).activityName,
          ...(sessions === null ? { targetAmount } : { unit: "SESSIONS", targetAmount: sessions }),
        };
      }),
      achievements: achievementsEarnedOn(earned, {
        paidIds: unlockIds,
        eventTimes: [
          ...logs.filter((l) => gameDateFromDb(l.gameDate) === gameDate).map((l) => l.loggedAt),
          ...completed.flatMap((q) => q.completedAt ?? []),
        ],
      }).map(({ code, title, xpReward }) => ({ code, title, xpReward })),
    };
  });
}
