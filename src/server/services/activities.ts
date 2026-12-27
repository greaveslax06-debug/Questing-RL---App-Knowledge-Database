import "server-only";
import { prisma } from "@/server/db";
import { isEliteQuestActivity } from "@/server/game/elite";
import { isLoggableActivity, versionStarts } from "@/server/game/logging";
import { canChangeInto } from "@/server/game/quests";
import { quickPicks } from "@/server/game/rewards";
import { eliteSessions, toQuestActivity } from "@/server/services/offers";
import type { ActivitiesResponse } from "@/lib/types";

/** How many of the player's recent logs quick picks look at. */
const QUICK_PICK_HISTORY = 200;

/**
 * The active activity catalog, for searching (creation skill picker and the log screen),
 * plus the player's quick picks: their open quests' activities, then their most-logged
 * activities, then the catalog defaults.
 */
export async function listActivities(userId: string): Promise<ActivitiesResponse> {
  const [rows, character] = await Promise.all([
    prisma.activity.findMany({
      where: { active: true },
      include: { skill: { select: { name: true } } },
      // The catalog's own order: category, activity, then Light to Heavy. Search results keep it.
      orderBy: [{ category: "asc" }, { activityGroup: "asc" }, { intensity: "asc" }],
    }),
    prisma.character.findUnique({ where: { userId }, select: { id: true } }),
  ]);

  const [history, questObjectives] = character
    ? await Promise.all([
        prisma.activityLog.findMany({
          where: { characterId: character.id, deletedAt: null },
          orderBy: { loggedAt: "desc" },
          take: QUICK_PICK_HISTORY,
          select: { loggedAt: true, activity: { select: { code: true } } },
        }),
        prisma.questObjective.findMany({
          where: { quest: { characterId: character.id, status: "ACTIVE", upgradeOffer: null } },
          orderBy: [{ quest: { kind: "asc" } }, { quest: { slotIndex: "asc" } }, { position: "asc" }],
          select: { activity: { select: { code: true } } },
        }),
      ])
    : [[], []];

  const loggable = rows.filter((a) => isLoggableActivity(a.activityGroup));
  const loggableCodes = new Set(loggable.map((a) => a.code));
  const picks = quickPicks({
    questCodes: questObjectives.map((o) => o.activity.code).filter((code) => loggableCodes.has(code)),
    history: history
      .map((h) => ({ code: h.activity.code, loggedAt: h.loggedAt }))
      .filter((h) => loggableCodes.has(h.code)),
    defaults: loggable.filter((a) => a.defaultQuickPick).map((a) => a.code).sort(), // By code.
  });

  const byGroup = new Map<string, typeof rows>();
  for (const a of rows) byGroup.set(a.activityGroup, [...(byGroup.get(a.activityGroup) ?? []), a]);
  const starts = new Map([...byGroup.values()].flatMap((versions) => [...(versionStarts(versions) ?? [])]));

  return {
    activities: rows.map((a) => ({ a, quest: toQuestActivity(a) })).map(({ a, quest }) => ({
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
      startsAt: starts.get(a.code) ?? null,
      safetyNote: a.safetyNote,
      loggable: loggableCodes.has(a.code),
      attribute: a.attribute,
      canBeQuest: canChangeInto(a),
      elite: isEliteQuestActivity(quest) ? { sessions: eliteSessions(quest) } : null,
    })),
    quickPicks: picks,
  };
}
