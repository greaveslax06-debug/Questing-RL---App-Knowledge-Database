import "server-only";
import { prisma } from "@/server/db";
import { CATEGORIES } from "@/lib/categories";
import type { SkillsByCategory } from "@/lib/types";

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
