import "server-only";
import { prisma } from "@/server/db";
import { isEliteQuestActivity } from "@/server/game/elite";
import { isLoggableActivity } from "@/server/game/logging";
import { canChangeInto } from "@/server/game/quests";
import { hasRoomForOwn } from "@/server/game/ownActivities";
import { quickPicks } from "@/server/game/rewards";
import { versionStarts } from "@/server/game/versions";
import { CATALOG_ONLY, visibleTo } from "@/server/services/catalog";
import { eliteSessions, toQuestActivity } from "@/server/services/offers";
import type { Tx } from "@/server/services/tx";
import { artOf } from "@/lib/activityArt";
import { shownActivity } from "@/lib/format";
import type { ActivitiesResponse, LastLog } from "@/lib/types";

/** How many of the player's recent logs quick picks look at. */
const QUICK_PICK_HISTORY = 200;

/** How long ago a log can have been made and still be changed: today, or the day that just ended. */
const EDITABLE_LOG_HOURS = 72;

/**
 * The active activity catalog, for searching (creation skill picker and the log screen), with the ones
 * the player created, plus the player's quick picks: their open quests' activities, then their
 * most-logged activities, then the catalog defaults.
 *
 * One of the player's own that was changed or deleted keeps the rows its recent logs were made with,
 * marked as not loggable: those logs can still be corrected, and nothing offers it.
 */
export async function listActivities(userId: string, now: Date): Promise<ActivitiesResponse> {
  const character = await prisma.character.findUnique({ where: { userId }, select: { id: true } });
  const recent = new Date(now.getTime() - EDITABLE_LOG_HOURS * 60 * 60_000);
  const rows = await prisma.activity.findMany({
    where: character
      ? {
          OR: [
            { active: true, ...visibleTo(character.id) },
            { ownActivity: { characterId: character.id }, activityGroup: { in: await ownGroupsLogged(character.id, recent) } },
          ],
        }
      : { active: true, ...CATALOG_ONLY },
    include: { skill: { select: { name: true } } },
    // The catalog's own order: category, activity, then Light to Heavy. Search results keep it.
    orderBy: [{ category: "asc" }, { activityGroup: "asc" }, { intensity: "asc" }],
  });

  const [history, questObjectives] = character
    ? await Promise.all([
        prisma.activityLog.findMany({
          where: { characterId: character.id, deletedAt: null },
          orderBy: { loggedAt: "desc" },
          take: QUICK_PICK_HISTORY,
          select: { loggedAt: true, activity: { select: { activityGroup: true, ownActivityId: true } } },
        }),
        prisma.questObjective.findMany({
          where: { quest: { characterId: character.id, status: "ACTIVE", upgradeOffer: null } },
          orderBy: [{ quest: { kind: "asc" } }, { quest: { slotIndex: "asc" } }, { position: "asc" }],
          select: { activity: { select: { activityGroup: true, ownActivityId: true } } },
        }),
      ])
    : [[], []];

  const loggable = rows.filter((a) => a.active && isLoggableActivity(a.activityGroup));
  const loggableGroups = new Set(loggable.map((a) => a.activityGroup));
  // One the player changed is one activity, whichever version of it was logged.
  const ownGroups = new Map(loggable.flatMap((a) => (a.ownActivityId ? [[a.ownActivityId, a.activityGroup] as const] : [])));
  const groupNow = (a: { activityGroup: string; ownActivityId: string | null }) =>
    (a.ownActivityId && ownGroups.get(a.ownActivityId)) || a.activityGroup;
  const picks = quickPicks({
    questGroups: questObjectives.map((o) => groupNow(o.activity)).filter((group) => loggableGroups.has(group)),
    history: history
      .map((h) => ({ activityGroup: groupNow(h.activity), loggedAt: h.loggedAt }))
      .filter((h) => loggableGroups.has(h.activityGroup)),
    defaults: loggable.filter((a) => a.defaultQuickPick).map((a) => a.activityGroup).sort(),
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
      unit: shownActivity(a).unit,
      defaultAmount: a.defaultAmount,
      maxAmountPerLog: a.maxAmountPerLog,
      startsAt: starts.get(a.code) ?? null,
      safetyNote: a.safetyNote,
      loggable: loggableGroups.has(a.activityGroup),
      attribute: a.attribute,
      canBeQuest: canChangeInto(a),
      elite: isEliteQuestActivity(quest) ? { sessions: eliteSessions(quest) } : null,
      own: a.ownActivityId !== null,
      art: artOf(a),
    })),
    quickPicks: picks,
    ownFull: !hasRoomForOwn(ownGroups.size),
  };
}

/** The activity groups of the player's own activities that they've logged since `from`. */
async function ownGroupsLogged(characterId: string, from: Date): Promise<string[]> {
  const logged = await prisma.activity.findMany({
    where: { ownActivity: { characterId }, logs: { some: { deletedAt: null, loggedAt: { gte: from } } } },
    distinct: ["activityGroup"],
    select: { activityGroup: true },
  });
  return logged.map((a) => a.activityGroup);
}

/**
 * The amount each version was last logged with, newest first, for the log form to start with
 * (B-085). The latest is the one logged last, whenever it was done. A deleted log doesn't count.
 */
export async function loadLastLogs(db: Pick<Tx, "activityLog">, characterId: string): Promise<LastLog[]> {
  const logs = await db.activityLog.findMany({
    where: { characterId, deletedAt: null },
    distinct: ["activityId"],
    orderBy: [{ loggedAt: "desc" }, { id: "desc" }],
    select: { amount: true, activity: { select: { code: true } } },
  });
  return logs.map((l) => ({ activityCode: l.activity.code, amount: l.amount }));
}
