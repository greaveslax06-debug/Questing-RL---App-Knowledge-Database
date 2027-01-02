import "server-only";
import { prisma } from "@/server/db";
import { shiftGameDate, type GameDate } from "@/server/game/gameDay";
import { canSeeJourneyAgain, isJourneyDue, journeyOrbs, levelsBrought, shareOfDay } from "@/server/game/journey";
import { DAY_CLOCK_SELECT, dayState, gameDateToDb, journeyDays } from "@/server/services/day";
import { loadTrainedDays, namedOrb } from "@/server/services/hall";
import { LOG_VIEW_INCLUDE, logViews } from "@/server/services/logs";
import type { JourneyView } from "@/lib/types";

// The day's journey (R13.7 of docs/IMPLEMENTATION_SPEC.md): a day's activities with their times and what
// each one brought. Read-only, and worked out from what's saved each time, so seeing it earns nothing
// (EX-HALL-001). services/dailyLogin.ts remembers the mornings that opened on one.

/** The journey of the last day that's over, while it can be seen or is about to play. Null without one. */
export async function loadLastJourney(userId: string, now: Date): Promise<JourneyView | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    select: { id: true, journeyShownOn: true, ...DAY_CLOCK_SELECT },
  });
  if (!character) return null;
  const days = await journeyDays(prisma, character, now);
  if (days.lastLogged === null || !(canSeeJourneyAgain(days) || isJourneyDue(days, true))) return null;
  return loadJourney(character.id, days.lastLogged, now);
}

/** One day's journey, or null with nothing logged. */
export async function loadJourney(characterId: string, gameDate: GameDate, now: Date): Promise<JourneyView | null> {
  const logs = await prisma.activityLog.findMany({
    where: { characterId, gameDate: gameDateToDb(gameDate), deletedAt: null },
    orderBy: [{ doneAt: "asc" }, { loggedAt: "asc" }, { id: "asc" }],
    include: LOG_VIEW_INCLUDE,
  });
  if (logs.length === 0) return null;
  const character = await prisma.character.findUniqueOrThrow({
    where: { id: characterId },
    select: { levelReached: true, ...DAY_CLOCK_SELECT },
  });
  const [views, trained, brought] = await Promise.all([
    logViews(logs, dayState(character, now), now),
    loadTrainedDays(characterId, shiftGameDate(gameDate, -1), gameDate),
    loadBrought(characterId, character.levelReached),
  ]);
  const { orbs, ...hearth } = journeyOrbs(trained, gameDate);
  return {
    gameDate,
    stops: views.map((log) => ({
      id: log.id,
      activityName: log.activityName,
      amount: log.amount,
      unit: log.unit,
      doneAt: log.doneAt,
      share: shareOfDay(new Date(log.doneAt), gameDate, character.timeZone),
      attribute: log.art.attribute,
      gain: log.attribute && { name: log.attribute.name, added: log.attribute.added },
      questsCompleted: brought.quests.get(log.id) ?? 0,
      level: brought.levels.get(log.id) ?? null,
      achievements: brought.achievements.get(log.id) ?? [],
    })),
    orbs: orbs.map(namedOrb),
    ...hearth,
  };
}

/**
 * The quests, level-ups and achievements each log brought. An achievement is saved with the instant of
 * what earned it: a new log, an edit of one, or the quest it finished. One from anything else, such as
 * the day change that counts a streak, belongs to no log.
 */
async function loadBrought(characterId: string, levelReached: number) {
  const [entries, finished, unlocks] = await Promise.all([
    prisma.xpLog.findMany({
      where: { characterId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { sourceType: true, sourceId: true, amount: true },
    }),
    prisma.quest.findMany({
      where: { characterId, status: "COMPLETED", finishedById: { not: null } },
      select: { id: true, finishedById: true },
    }),
    prisma.characterAchievement.findMany({
      where: { characterId },
      orderBy: { achievement: { sortOrder: "asc" } },
      select: { id: true, unlockedAt: true, achievement: { select: { title: true } } },
    }),
  ]);
  const corrections = await prisma.logCorrection.findMany({
    where: {
      log: { characterId },
      OR: [
        { changedAt: { in: unlocks.map((u) => u.unlockedAt) } },
        { id: { in: entries.filter((e) => e.sourceType === "LOG_CORRECTION").map((e) => e.sourceId) } },
      ],
    },
    select: { id: true, logId: true, changedAt: true },
  });
  const unlockLogs = await prisma.activityLog.findMany({
    where: { characterId, loggedAt: { in: unlocks.map((u) => u.unlockedAt) } },
    select: { id: true, loggedAt: true },
  });

  const logAt = new Map([
    ...corrections.map((c) => [c.changedAt.getTime(), c.logId] as const),
    ...unlockLogs.map((l) => [l.loggedAt.getTime(), l.id] as const),
  ]);
  const logOfUnlock = new Map(unlocks.map((u) => [u.id, logAt.get(u.unlockedAt.getTime()) ?? null]));
  const logOfQuest = new Map(finished.map((q) => [q.id, q.finishedById]));
  const logOfCorrection = new Map(corrections.map((c) => [c.id, c.logId]));
  const logOf = ({ sourceType, sourceId }: (typeof entries)[number]): string | null => {
    switch (sourceType) {
      case "ACTIVITY_LOG":
        return sourceId;
      case "QUEST":
        return logOfQuest.get(sourceId) ?? null;
      case "ACHIEVEMENT":
        return logOfUnlock.get(sourceId) ?? null;
      case "LOG_CORRECTION":
        return logOfCorrection.get(sourceId) ?? null;
      default:
        return null;
    }
  };

  const quests = new Map<string, number>();
  for (const logId of logOfQuest.values()) if (logId) quests.set(logId, (quests.get(logId) ?? 0) + 1);
  const achievements = new Map<string, string[]>();
  for (const u of unlocks) {
    const logId = logOfUnlock.get(u.id);
    if (logId) achievements.set(logId, [...(achievements.get(logId) ?? []), u.achievement.title]);
  }
  return { quests, achievements, levels: levelsBrought(entries.map((e) => ({ logId: logOf(e), amount: e.amount })), levelReached) };
}
