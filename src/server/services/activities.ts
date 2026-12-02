import "server-only";
import { prisma } from "@/server/db";
import { isLoggableActivity } from "@/server/game/logging";
import { quickPicks } from "@/server/game/rewards";
import type { ActivitiesResponse } from "@/lib/types";

/** How many of the player's recent logs quick picks look at. */
const QUICK_PICK_HISTORY = 200;

/**
 * The active activity catalog, for searching (creation skill picker and the log screen),
 * plus the player's quick picks: their most-logged activities, then the catalog defaults.
 */
export async function listActivities(userId: string): Promise<ActivitiesResponse> {
  const [rows, character] = await Promise.all([
    prisma.activity.findMany({
      where: { active: true },
      include: { skill: { select: { name: true } } },
      orderBy: { code: "asc" },
    }),
    prisma.character.findUnique({ where: { userId }, select: { id: true } }),
  ]);

  const history = character
    ? await prisma.activityLog.findMany({
        where: { characterId: character.id, deletedAt: null },
        orderBy: { loggedAt: "desc" },
        take: QUICK_PICK_HISTORY,
        select: { loggedAt: true, activity: { select: { code: true } } },
      })
    : [];

  const loggable = rows.filter((a) => isLoggableActivity(a.activityGroup));
  const loggableCodes = new Set(loggable.map((a) => a.code));
  const picks = quickPicks(
    history.map((h) => ({ code: h.activity.code, loggedAt: h.loggedAt })).filter((h) => loggableCodes.has(h.code)),
    loggable.filter((a) => a.defaultQuickPick).map((a) => a.code),
  );

  return {
    activities: rows.map((a) => ({
      code: a.code,
      activityGroup: a.activityGroup,
      name: a.name,
      aliases: a.aliases,
      intensity: a.intensity,
      category: a.category,
      specialization: a.specialization,
      skillId: a.skillId,
      skillName: a.skill.name,
      unit: a.unit,
      defaultAmount: a.defaultAmount,
      maxAmountPerLog: a.maxAmountPerLog,
      loggable: loggableCodes.has(a.code),
    })),
    quickPicks: picks,
  };
}
