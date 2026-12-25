// Catalog search for the skill picker and the log screens. Browser-safe text matching only, no game rules.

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

/** How an activity was found, in the order results are listed. */
export type ActivityMatch = {
  activity: ActivityOption;
  /** ALIAS: the query is one of its aliases. NAME: its name matches. ALSO_KNOWN_AS: part of an alias does. */
  by: "ALIAS" | "NAME" | "ALSO_KNOWN_AS";
  /** The alias that matched, or null for a name match. */
  alias: string | null;
};

/**
 * Finds activities in three steps (docs/ACTIVITY_CATALOG.md, Help me find it): the query is
 * exactly one of the aliases, then the name matches in full or in part, then part of an
 * alias does. "PT" lists Physical therapy first, then Elliptical. Each step needs every word
 * of the query (the last one also takes words from the name, so "heavy lifting" finds the
 * heavy gym session) and keeps catalog order.
 */
export function searchActivities(activities: readonly ActivityOption[], query: string, limit = 20): ActivityMatch[] {
  const wanted = normalize(query);
  if (wanted === "") return [];
  const words = wanted.split(" ");
  const steps: Record<ActivityMatch["by"], ActivityMatch[]> = { ALIAS: [], NAME: [], ALSO_KNOWN_AS: [] };
  for (const activity of activities) {
    const exact = activity.aliases.find((alias) => normalize(alias) === wanted);
    if (exact !== undefined) {
      steps.ALIAS.push({ activity, by: "ALIAS", alias: exact });
      continue;
    }
    const name = normalize(activity.name);
    if (words.every((w) => name.includes(w))) {
      steps.NAME.push({ activity, by: "NAME", alias: null });
      continue;
    }
    const alias = activity.aliases.find((a) => {
      const text = normalize(a);
      return words.some((w) => text.includes(w)) && words.every((w) => text.includes(w) || name.includes(w));
    });
    if (alias !== undefined) steps.ALSO_KNOWN_AS.push({ activity, by: "ALSO_KNOWN_AS", alias });
  }
  return [...steps.ALIAS, ...steps.NAME, ...steps.ALSO_KNOWN_AS].slice(0, limit);
}
