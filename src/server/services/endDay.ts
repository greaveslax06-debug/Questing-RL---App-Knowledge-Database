import "server-only";
import { prisma } from "@/server/db";
import { dayToEnd, daySummary } from "@/server/game/endDay";
import type { GameDate, LateNightAnswer } from "@/server/game/gameDay";
import { getCharacterSheet, type ServiceError } from "@/server/services/character";
import { dayClock, gameDateToDb } from "@/server/services/day";
import { loadHall } from "@/server/services/hall";
import { loadJourney } from "@/server/services/journey";
import { mainStreakView } from "@/server/services/streaks";
import { Refusal, TRANSACTION_OPTIONS, lockCharacter, refuse } from "@/server/services/tx";
import { formatGameDate, shownActivity } from "@/lib/format";
import type { DayCloseView, EndDayResponse, GameEvent, LateNightDetails } from "@/lib/types";

// End the day (docs/LOGOUT_RITUAL.md, R4.3 of docs/IMPLEMENTATION_SPEC.md). Records the
// ended day once per character and returns the close that sums it up. It grants nothing
// and locks nothing, and the player stays signed in.

type Result = { ok: true; response: EndDayResponse } | (ServiceError & { details?: LateNightDetails });

/**
 * Ends the player's day. The client sends only yes or no in the late-night window; the
 * server works out the date. Ending a day again changes nothing and shows its close.
 */
export async function endDay(userId: string, answer: LateNightAnswer | null, now: Date): Promise<Result> {
  let ended: { characterId: string; gameDate: GameDate } | { askAbout: GameDate };
  try {
    ended = await prisma.$transaction(async (tx) => {
      const character = await lockCharacter(tx, userId);
      const day = dayToEnd(now, dayClock(character), answer);
      if (!day.ok) {
        if (day.reason === "LATE_NIGHT_ANSWER_NEEDED") return { askAbout: day.askAbout };
        refuse(409, "DAY_CLOSED", "That day has already closed, and its deeds are safe in your chronicle. A new day has begun.");
      }
      await tx.endedDay.createMany({
        data: [{ characterId: character.id, gameDate: gameDateToDb(day.gameDate), endedAt: now }],
        skipDuplicates: true,
      });
      return { characterId: character.id, gameDate: day.gameDate };
    }, TRANSACTION_OPTIONS);
  } catch (error) {
    if (error instanceof Refusal) return error.error;
    throw error;
  }

  if ("askAbout" in ended) {
    return {
      ok: false,
      status: 409,
      code: "LATE_NIGHT_ANSWER_NEEDED",
      message: `It's late. Are you ending ${formatGameDate(ended.askAbout)}?`,
      details: { gameDate: ended.askAbout },
    };
  }

  // Loading the sheet judges any closed days first, so the close shows the right streak.
  const events: GameEvent[] = [];
  const character = await getCharacterSheet(userId, now, events);
  if (!character) throw new Error("Character missing after ending the day");
  const [close, hall, journey] = await Promise.all([
    dayClose(ended.characterId, ended.gameDate, character.gameDate),
    loadHall(userId, now, ended.gameDate),
    loadJourney(ended.characterId, ended.gameDate, now),
  ]);
  if (!hall) throw new Error("Character missing after ending the day");
  return { ok: true, response: { character, events, close, hall, journey } };
}

/** The close: what a day added up to. Load the character sheet first, which judges closed days. */
export async function dayClose(characterId: string, gameDate: GameDate, today: GameDate): Promise<DayCloseView> {
  const [entries, streak] = await Promise.all([
    prisma.xpLog.findMany({
      where: { characterId, gameDate: gameDateToDb(gameDate) },
      orderBy: { createdAt: "asc" },
      select: { sourceType: true, sourceId: true, payout: true, amount: true },
    }),
    mainStreakView(characterId, gameDate),
  ]);
  const { xpEarned, questIds } = daySummary(entries);
  const quests = await prisma.quest.findMany({
    where: { characterId, id: { in: questIds } },
    select: { id: true, objectives: { where: { position: 0 }, select: { activity: { select: { name: true, unit: true, versionsDifferBy: true } } } } },
  });
  const names = new Map(quests.map((q) => [q.id, shownActivity(q.objectives[0].activity).activityName]));
  return {
    gameDate,
    today: gameDate === today,
    xpEarned,
    questsCompleted: questIds.map((id) => ({ id, activityName: names.get(id) ?? "Quest" })),
    streak: { count: streak.count, dayMarked: streak.todayMarked },
  };
}
