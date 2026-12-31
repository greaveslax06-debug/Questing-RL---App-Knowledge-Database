// Catalog search for the skill picker and the log screens. Browser-safe text matching only, no game rules.

import { groupActivities, type ActivityGroup } from "./activities";
import { activityBaseName } from "./format";
import type { ActivityOption } from "./types";

export type SkillMatch = {
  skillId: string;
  skillName: string;
  /** Up to 3 activity names that matched, to show why the skill came up. */
  activities: string[];
};

/** Lower case, without accents or punctuation. Players name activities in any language, so every letter counts. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Skills whose activities match every word of the query, searching activity names,
 * aliases, skill names and specializations. "rock climbing" finds Climbing.
 */
export function searchSkillsByActivity(activities: readonly ActivityOption[], query: string): SkillMatch[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];

  const bySkill = new Map<string, SkillMatch>();
  for (const a of activities.filter((option) => option.loggable)) {
    const haystack = normalize([a.name, ...a.aliases, a.skillName, a.specialization].join(" "));
    if (!words.every((w) => haystack.includes(w))) continue;
    const match = bySkill.get(a.skillId) ?? { skillId: a.skillId, skillName: a.skillName, activities: [] };
    const name = activityBaseName(a.name);
    if (match.activities.length < 3 && !match.activities.includes(name)) match.activities.push(name);
    bySkill.set(a.skillId, match);
  }
  return [...bySkill.values()].sort((x, y) => x.skillName.localeCompare(y.skillName));
}

/** An activity that was found, once whatever its versions. Results are listed in the order of `by`. */
export type ActivityMatch = {
  activity: ActivityGroup;
  /** ALIAS: the query is one of its aliases. NAME: its name matches. ALSO_KNOWN_AS: part of an alias does. */
  by: "ALIAS" | "NAME" | "ALSO_KNOWN_AS";
  /** The alias that matched, or null for a name match. */
  alias: string | null;
  /** The versions the query names, or else those that matched best. The log form opens on one of them. */
  versions: ActivityOption[];
};

const STEPS = ["ALIAS", "NAME", "ALSO_KNOWN_AS"] as const;

function nameMatches(version: ActivityOption, wanted: string): boolean {
  const name = normalize(version.name);
  return wanted.split(" ").every((w) => name.includes(w));
}

/** How one version matches a query, or null. */
function matchVersion(version: ActivityOption, wanted: string): Pick<ActivityMatch, "by" | "alias"> | null {
  const words = wanted.split(" ");
  const exact = version.aliases.find((alias) => normalize(alias) === wanted);
  if (exact !== undefined) return { by: "ALIAS", alias: exact };
  if (nameMatches(version, wanted)) return { by: "NAME", alias: null };
  const name = normalize(version.name);
  const alias = version.aliases.find((a) => {
    const text = normalize(a);
    return words.some((w) => text.includes(w)) && words.every((w) => text.includes(w) || name.includes(w));
  });
  return alias === undefined ? null : { by: "ALSO_KNOWN_AS", alias };
}

/**
 * Finds activities in three steps (docs/ACTIVITY_CATALOG.md, Help me find it): the query is
 * exactly one of the aliases, then the name matches in full or in part, then part of an
 * alias does. "PT" lists Physical therapy first, then Elliptical. Each step needs every word
 * of the query (the last one also takes words from the name) and keeps catalog order. An activity
 * shows once, for the best match among its versions: "driving range" finds Golf, with that action.
 */
export function searchActivities(activities: readonly ActivityOption[], query: string, limit = 20): ActivityMatch[] {
  const wanted = normalize(query);
  if (wanted === "") return [];
  const matches = groupActivities(activities).flatMap((activity): ActivityMatch[] => {
    const found = activity.versions.flatMap((version) => {
      const match = matchVersion(version, wanted);
      return match ? [{ version, ...match, named: nameMatches(version, wanted) }] : [];
    });
    const by = STEPS.find((step) => found.some((f) => f.by === step));
    if (!by) return [];
    const best = found.filter((f) => f.by === by);
    // An activity's actions often share their aliases, so the one the query names comes first.
    const named = found.filter((f) => f.named);
    return [{ activity, by, alias: best[0].alias, versions: (named.length > 0 ? named : best).map((f) => f.version) }];
  });
  return STEPS.flatMap((step) => matches.filter((m) => m.by === step)).slice(0, limit);
}

/** Words too common to say what an activity is. */
const SMALL_WORDS = new Set(["the", "and", "for", "with", "from", "session", "practice", "time"]);

/** "jogging" and "jog", or "climb" and "climbing": one starts with the other. */
const sameStart = (a: string, b: string) => a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a));

/**
 * Activities close to a name the player is about to give one of their own ("Is it one of these?",
 * docs/ACTIVITY_CATALOG.md, Your Own Activities): what a search finds, then those that share a word
 * with it, by name or search words. The more words they share, the higher they are.
 */
export function closeMatches(activities: readonly ActivityOption[], name: string, limit = 6): ActivityMatch[] {
  const found = searchActivities(activities, name, limit);
  const words = normalize(name).split(" ").filter((w) => !SMALL_WORDS.has(w));
  const close = groupActivities(activities)
    .filter((activity) => !found.some((m) => m.activity.group === activity.group))
    .map((activity) => {
      const known = normalize(activity.versions.flatMap((v) => [v.name, ...v.aliases]).join(" ")).split(" ");
      return { activity, shared: words.filter((w) => known.some((k) => sameStart(w, k))).length };
    })
    .filter((c) => c.shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ activity }): ActivityMatch => ({ activity, by: "NAME", alias: null, versions: activity.versions }));
  return [...found, ...close].slice(0, limit);
}
