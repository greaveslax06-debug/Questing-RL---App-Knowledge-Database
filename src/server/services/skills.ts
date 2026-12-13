import "server-only";
import { prisma } from "@/server/db";
import { CATEGORIES } from "@/lib/categories";
import type { InterestsByCategory, SkillsByCategory } from "@/lib/types";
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
    where: { active: true },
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

/** Every specialization a player can pick as an interest. */
export async function interestNames(db: Pick<Tx, "activity">): Promise<Set<string>> {
  const rows = await db.activity.findMany({
    where: { active: true },
    distinct: ["specialization"],
    select: { specialization: true },
  });
  return new Set(rows.map((r) => r.specialization));
}
