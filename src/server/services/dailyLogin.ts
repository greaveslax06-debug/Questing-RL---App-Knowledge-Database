import "server-only";
import { prisma } from "@/server/db";
import { isLoginDue, streakFire, type StreakFire } from "@/server/game/dailyLogin";
import type { GameDate } from "@/server/game/gameDay";
import { isCheckInOpen } from "@/server/game/sleep";
import { waitingFor } from "@/server/game/streaks";
import type { ServiceError } from "@/server/services/character";
import { dayClock, dayState, gameDateFromDb, gameDateToDb, type DayClockRow } from "@/server/services/day";

// The daily login (docs/STREAK_SYSTEM.md, Display; R11.5 of docs/IMPLEMENTATION_SPEC.md). Seeing it
// changes only the game date it last showed (EX-STREAK-007).

type LoginRow = DayClockRow & { id: string; loginShownOn: Date | null; firstGameDate: Date };

/** The login screen and the main streak's fire, for the character sheet. Call after judging. */
export async function loadLogin(
  character: LoginRow,
  params: { now: Date; count: number; /** Yesterday, while the app asks about finishing it. */ askAbout: GameDate | null },
): Promise<{ loginDue: boolean; fire: StreakFire }> {
  const { now, count, askAbout } = params;
  const day = dayState(character, now);
  const { closedThrough } = waitingFor(day, askAbout);
  const unjudged =
    count > 0
      ? null
      : await prisma.activityLog.findFirst({
          where: { characterId: character.id, deletedAt: null, gameDate: { gt: gameDateToDb(closedThrough) } },
          select: { id: true },
        });
  return {
    loginDue: isLoginDue({
      today: day.gameDate,
      shownOn: character.loginShownOn && gameDateFromDb(character.loginShownOn),
      firstGameDate: gameDateFromDb(character.firstGameDate),
      morning: isCheckInOpen(now, dayClock(character)),
      askingAboutYesterday: askAbout !== null,
    }),
    fire: streakFire({ count, loggedSinceJudged: unjudged !== null }),
  };
}

/** The player opened the guild doors, so the login stays away until the next day. Again changes nothing. */
export async function beginDay(userId: string, now: Date): Promise<{ ok: true } | ServiceError> {
  const character = await prisma.character.findUnique({ where: { userId } });
  if (!character) return { ok: false, status: 404, code: "NO_CHARACTER", message: "Create your character first." };
  // Before 3:00 AM it hasn't shown yet, so there's nothing to put away.
  if (!isCheckInOpen(now, dayClock(character))) return { ok: true };
  const today = gameDateToDb(dayState(character, now).gameDate);
  await prisma.character.updateMany({
    where: { id: character.id, OR: [{ loginShownOn: null }, { loginShownOn: { lt: today } }] },
    data: { loginShownOn: today },
  });
  return { ok: true };
}
