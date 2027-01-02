import "server-only";
import { prisma } from "@/server/db";
import { avatarLook } from "@/server/game/avatars";
import { ATTRIBUTE_INFO, GUILD_HALL } from "@/server/game/config";
import type { GameDate } from "@/server/game/gameDay";
import { earnedToday, hallOrbs, orbsCountFrom, trophyOf, type Orb } from "@/server/game/hall";
import { characterProgress } from "@/server/game/levels";
import { DAY_CLOCK_SELECT, dayState, gameDateFromDb, gameDateToDb } from "@/server/services/day";
import type { HallView } from "@/lib/types";

// The guild hall (R13.6 of docs/IMPLEMENTATION_SPEC.md): the newest achievements, and an orb for each
// attribute. Read-only, so seeing it earns nothing, however often (EX-HALL-001).

/** An orb with its attribute's name. */
export const namedOrb = <O extends Orb>(orb: O) => ({ ...orb, name: ATTRIBUTE_INFO[orb.attribute].name });

/** The credit that decides the orbs of the days from `from` through `through`. */
export async function loadTrainedDays(characterId: string, from: GameDate, through: GameDate) {
  const credits = await prisma.attributeCredit.findMany({
    where: { characterId, gameDate: { gte: gameDateToDb(orbsCountFrom(from)), lte: gameDateToDb(through) } },
    select: { attribute: true, gameDate: true, points: true },
  });
  return credits.map((c) => ({ ...c, gameDate: gameDateFromDb(c.gameDate) }));
}

/** The hall as it stands today, or on `endedOn`, the day the player is ending. Null without a character. */
export async function loadHall(userId: string, now: Date, endedOn?: GameDate): Promise<HallView | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    select: { id: true, avatar: true, totalXp: true, levelReached: true, ...DAY_CLOCK_SELECT },
  });
  if (!character) return null;
  const through = endedOn ?? dayState(character, now).gameDate;

  const [unlocks, trained] = await Promise.all([
    prisma.characterAchievement.findMany({
      where: { characterId: character.id },
      // Ones earned together keep the catalog's order, as on the Achievements tab.
      orderBy: [{ unlockedAt: "desc" }, { achievement: { sortOrder: "asc" } }],
      take: GUILD_HALL.trophies,
      select: { unlockedAt: true, achievement: { select: { code: true, title: true, kind: true, category: true } } },
    }),
    loadTrainedDays(character.id, through, through),
  ]);

  const { orbs, balanced } = hallOrbs(trained, through);
  return {
    trophies: unlocks.map(({ achievement: a }) => ({ code: a.code, title: a.title, trophy: trophyOf(a) })),
    newToday: unlocks.length > 0 && earnedToday(unlocks[0].unlockedAt, { through, now, timeZone: character.timeZone }),
    orbs: orbs.map(namedOrb),
    orbDays: GUILD_HALL.orbDays,
    balanced,
    avatar: character.avatar,
    look: avatarLook(characterProgress(character.totalXp, character.levelReached).level),
  };
}
