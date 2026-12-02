import "server-only";
import { prisma } from "@/server/db";
import type { ActivityOption } from "@/lib/types";

/** The active activity catalog, for searching (creation skill picker, and the log screen in M4). */
export async function listActivities(): Promise<ActivityOption[]> {
  const rows = await prisma.activity.findMany({
    where: { active: true },
    include: { skill: { select: { name: true } } },
    orderBy: { code: "asc" },
  });
  return rows.map((a) => ({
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
  }));
}
