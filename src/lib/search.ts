// Catalog search for the skill picker. Browser-safe text matching only, no game rules.

import type { ActivityOption } from "./types";

export type SkillMatch = {
  skillId: string;
  skillName: string;
  /** Up to 3 activity names that matched, to show why the skill came up. */
  activities: string[];
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Skills whose activities match every word of the query, searching activity names,
 * aliases, skill names and specializations. "rock climbing" finds Climbing.
 */
export function searchSkillsByActivity(activities: readonly ActivityOption[], query: string): SkillMatch[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];

  const bySkill = new Map<string, SkillMatch>();
  for (const a of activities) {
    const haystack = normalize([a.name, ...a.aliases, a.skillName, a.specialization].join(" "));
    if (!words.every((w) => haystack.includes(w))) continue;
    const match = bySkill.get(a.skillId) ?? { skillId: a.skillId, skillName: a.skillName, activities: [] };
    if (match.activities.length < 3 && !match.activities.includes(a.name)) match.activities.push(a.name);
    bySkill.set(a.skillId, match);
  }
  return [...bySkill.values()].sort((x, y) => x.skillName.localeCompare(y.skillName));
}

/**
 * Activities matching every word of the query, searching names, aliases, skill names
 * and specializations ("lifting" finds the gym sessions). Catalog order is kept.
 */
export function searchActivities(
  activities: readonly ActivityOption[],
  query: string,
  limit = 20,
): ActivityOption[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const results: ActivityOption[] = [];
  for (const a of activities) {
    const haystack = normalize([a.name, ...a.aliases, a.skillName, a.specialization].join(" "));
    if (words.every((w) => haystack.includes(w))) results.push(a);
    if (results.length >= limit) break;
  }
  return results;
}
