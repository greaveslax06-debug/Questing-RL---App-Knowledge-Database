import "server-only";
import { prisma } from "@/server/db";
import { CATEGORIES } from "@/lib/categories";
import type { InterestsByCategory, SkillsByCategory } from "@/lib/types";
import type { GameDate } from "@/server/game/gameDay";
import { CATALOG_ONLY } from "@/server/services/catalog";
import { suggestSkills, suggestionsFrom } from "@/server/game/skillSwaps";
import { gameDateToDb } from "@/server/services/day";
import type { Tx } from "@/server/services/tx";

/** The skill catalog grouped by life category, for choosing starter skills. */
export async function listSkillsByCategory(): Promise<SkillsByCategory> {
  const skills = await prisma.skill.findMany({ orderBy: { name: "asc" } });
  const grouped = Object.fromEntries(CATEGORIES.map((c) => [c, []])) as unknown as SkillsByCategory;
  for (const s of skills) {
    grouped[s.category].push({
      id: s.id,
      name: s.name,
      category: s.category,
      specialization: s.specialization,
    });
  }
  return grouped;
}

/**
 * The interests a player can pick: the catalog's specializations, each with its skills.
 * They come from the activities, because a skill can span two specializations (Endurance is
 * in both Cardio and Outdoor Training).
 */
export async function listInterests(): Promise<InterestsByCategory> {
  const rows = await prisma.activity.findMany({
    where: { active: true, ...CATALOG_ONLY },
    distinct: ["specialization", "skillId"],
    select: { category: true, specialization: true, skill: { select: { id: true, name: true } } },
    orderBy: [{ specialization: "asc" }, { skill: { name: "asc" } }],
  });
  const grouped = Object.fromEntries(CATEGORIES.map((c) => [c, []])) as unknown as InterestsByCategory;
  for (const row of rows) {
    const options = grouped[row.category];
    const option = options.find((o) => o.name === row.specialization);
    if (option) option.skills.push(row.skill);
    else options.push({ name: row.specialization, skills: [row.skill] });
  }
  return grouped;
}

/** The skills to suggest for an empty slot or a swap, from the player's recent logs, best first. */
export async function suggestedSkills(
  db: Pick<Tx, "activityLog" | "activity" | "skill">,
  characterId: string,
  today: GameDate,
  slottedSkillIds: ReadonlySet<string>,
): Promise<{ id: string; name: string }[]> {
  const logged = await db.activityLog.groupBy({
    by: ["activityId"],
    where: { characterId, deletedAt: null, gameDate: { gte: gameDateToDb(suggestionsFrom(today)) } },
    _count: true,
    _max: { loggedAt: true },
  });
  if (logged.length === 0) return [];
  const activities = await db.activity.findMany({
    where: { id: { in: logged.map((l) => l.activityId) } },
    select: { id: true, skill: { select: { id: true, name: true } } },
  });
  const skillOf = new Map(activities.map((a) => [a.id, a.skill]));
  const suggested = suggestSkills(
    logged.map((l) => ({ skillId: skillOf.get(l.activityId)!.id, logs: l._count, lastLoggedAt: l._max.loggedAt! })),
    slottedSkillIds,
  );
  const names = new Map(activities.map((a) => [a.skill.id, a.skill.name]));
  return suggested.map((id) => ({ id, name: names.get(id)! }));
}

/** Every specialization a player can pick as an interest. */
export async function interestNames(db: Pick<Tx, "activity">): Promise<Set<string>> {
  const rows = await db.activity.findMany({
    where: { active: true, ...CATALOG_ONLY },
    distinct: ["specialization"],
    select: { specialization: true },
  });
  return new Set(rows.map((r) => r.specialization));
}
