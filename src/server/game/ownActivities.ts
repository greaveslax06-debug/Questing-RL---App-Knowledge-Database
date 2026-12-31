// Activities a player creates (docs/ACTIVITY_CATALOG.md, Your Own Activities; R12.2 of
// docs/IMPLEMENTATION_SPEC.md). A copy takes everything from the activity it's like and only needs less or
// more of it. One that's like nothing in the catalog has standard amounts. The player never sets
// XP, amounts or limits.

import type { ActivityArt } from "@/lib/activityArt";
import { activityBaseName } from "@/lib/format";
import { canTrainByStandard, type OwnDifficulty } from "@/lib/ownActivities";
import { OWN_ACTIVITIES, type Attribute } from "./config";
import { versionsByAmount, type ActivityVersion, type Intensity } from "./versions";

/** What the rules read of a catalog activity's version. */
export type CatalogVersion = ActivityVersion & {
  activityGroup: string;
  name: string;
  category: string;
  specialization: string;
  skillId: string;
  unit: string;
  maxAmountPerLog: number;
  characterXp: number;
  skillXp: number;
  intensityScore: number;
  attribute: Attribute;
  attributePoints: number;
  safetyNote: string | null;
};

export type OwnSkill = { id: string; name: string; category: string; specialization: string };

/** One version of a player's activity, ready to be saved. */
export type OwnVersion = Omit<CatalogVersion, "code" | "activityGroup" | "versionsDifferBy"> & {
  /** The version it copies its buffs from, or null for none. */
  copiedFrom: string | null;
};

/**
 * The amounts each version of a copy needs, from Light to Heavy. Harder takes 25% off and easier adds
 * 25%. Minutes round to the nearest 5 and other units to a whole number, halves up. A version that rounding
 * would take to 0, or to the same as the one before it, keeps the original's amount (approved 12/30/2026):
 * 1, 2 and 3 meals stay 1, 2 and 3.
 */
export function copyAmounts(original: readonly number[], unit: string, difficulty: OwnDifficulty): number[] {
  if (difficulty === "SAME") return [...original];
  const percent = 100 + (difficulty === "EASIER" ? 1 : -1) * OWN_ACTIVITIES.amountChangePercent;
  const step = unit === "MINUTES" ? OWN_ACTIVITIES.minutesStep : 1;
  const amounts: number[] = [];
  for (const amount of original) {
    const rounded = Math.floor((amount * percent) / 100 / step + 0.5) * step;
    amounts.push(rounded > (amounts.at(-1) ?? 0) ? rounded : amount);
  }
  return amounts;
}

/** What a version is saved as. Versions that count something keep its word: "Smoothie - 2 meals" (shownActivity). */
function versionName(name: string, original: { name: string; unit: string }, amount: number): string {
  const word = original.unit === "COUNT" ? original.name.match(/ - [\d.]+ ([a-z]+)$/)?.[1] : undefined;
  return word ? `${name} - ${amount} ${word}` : name;
}

/** A saved version's name after its activity is renamed. */
export function renamedVersion(versionNameNow: string, newName: string): string {
  return newName + versionNameNow.slice(activityBaseName(versionNameNow).length);
}

/**
 * The versions of a copy, or null when the activity's versions are separate actions, such as golf's:
 * then the new one gets standard amounts (standardVersions). Only the skill can differ.
 */
export function copyVersions(params: {
  name: string;
  like: readonly CatalogVersion[];
  difficulty: OwnDifficulty;
  skillId: string;
}): OwnVersion[] | null {
  const like = versionsByAmount(params.like);
  if (!like) return null;
  const amounts = copyAmounts(like.map((v) => v.defaultAmount), like[0].unit, params.difficulty);
  return like.map((v, i) => ({
    name: versionName(params.name, v, amounts[i]),
    intensity: v.intensity,
    category: v.category,
    specialization: v.specialization,
    skillId: params.skillId,
    unit: v.unit,
    defaultAmount: amounts[i],
    maxAmountPerLog: v.maxAmountPerLog,
    characterXp: v.characterXp,
    skillXp: v.skillXp,
    intensityScore: v.intensityScore,
    attribute: v.attribute,
    attributePoints: v.attributePoints,
    safetyNote: v.safetyNote,
    copiedFrom: v.code,
  }));
}

/** The attribute most of a skill's activities train. On a tie, the activity named after the skill decides. */
export function skillAttribute(
  skillName: string,
  activities: readonly Pick<CatalogVersion, "name" | "intensity" | "attribute">[],
): Attribute {
  // Each activity counts once. In order of name, so the answer never depends on the database.
  const light = activities.filter((a) => a.intensity === "LIGHT").sort((a, b) => a.name.localeCompare(b.name));
  const counts = new Map<Attribute, number>();
  for (const a of light) counts.set(a.attribute, (counts.get(a.attribute) ?? 0) + 1);
  const most = Math.max(...counts.values());
  const tied = light.filter((a) => counts.get(a.attribute) === most);
  return (tied.find((a) => activityBaseName(a.name) === skillName) ?? tied[0]).attribute;
}

/**
 * What a skill's icon is picked from: its own activity's when it has only one, or else its
 * specialization's, in the color of the attribute most of its activities train.
 */
export function skillArt(
  skill: { name: string; specialization: string },
  activities: readonly Pick<CatalogVersion, "name" | "intensity" | "attribute" | "activityGroup">[],
): ActivityArt {
  const groups = new Set(activities.map((a) => a.activityGroup));
  return {
    activityGroup: groups.size === 1 ? [...groups][0] : "",
    specialization: skill.specialization,
    attribute: activities.length > 0 ? skillAttribute(skill.name, activities) : "",
  };
}

/** The versions of an activity that's like nothing in the catalog, from the skill's active activities. */
export function standardVersions(params: {
  name: string;
  skill: OwnSkill;
  activities: readonly CatalogVersion[];
}): OwnVersion[] {
  const { name, skill } = params;
  const activities = params.activities.filter((a) => a.skillId === skill.id);
  const attribute = skillAttribute(skill.name, activities);
  const averageScore = (intensity: Intensity) => {
    const scores = activities.filter((a) => a.intensity === intensity).map((a) => a.intensityScore);
    return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
  };
  return OWN_ACTIVITIES.standard.versions.map(({ intensity, minutes, ...rewards }) => ({
    name,
    intensity,
    category: skill.category,
    specialization: skill.specialization,
    skillId: skill.id,
    unit: "MINUTES",
    defaultAmount: minutes,
    maxAmountPerLog: OWN_ACTIVITIES.standard.maxAmountPerLog,
    ...rewards,
    intensityScore: averageScore(intensity),
    attribute,
    safetyNote: null,
    copiedFrom: null,
  }));
}

export type OwnPlan = {
  likeGroup: string | null;
  difficulty: OwnDifficulty;
  skillId: string;
  versions: OwnVersion[];
};

/**
 * What a player's choices make, or why they can't be used. `like` is the catalog activity's active
 * versions, or null for standard amounts, and `skill` the one the player chose, if any.
 */
export function planOwnActivity(params: {
  name: string;
  like: readonly CatalogVersion[] | null;
  difficulty: OwnDifficulty;
  /** The skill it trains: the player's choice, or the original's. */
  skill: OwnSkill;
  /** The skill's active catalog activities, for standard amounts. */
  skillActivities: readonly CatalogVersion[];
}): { ok: true; plan: OwnPlan } | { ok: false; reason: "SKILL_NOT_ALLOWED" } {
  const { name, like, difficulty, skill } = params;
  if (like) {
    if (skill.id !== like[0].skillId && skill.category !== like[0].category) return { ok: false, reason: "SKILL_NOT_ALLOWED" };
    const versions = copyVersions({ name, like, difficulty, skillId: skill.id });
    if (versions) return { ok: true, plan: { likeGroup: like[0].activityGroup, difficulty, skillId: skill.id, versions } };
    // Separate actions use that activity's skill.
    if (skill.id !== like[0].skillId) return { ok: false, reason: "SKILL_NOT_ALLOWED" };
  }
  if (!canTrainByStandard(skill)) return { ok: false, reason: "SKILL_NOT_ALLOWED" };
  const versions = standardVersions({ name, skill, activities: params.skillActivities });
  return { ok: true, plan: { likeGroup: null, difficulty: "SAME", skillId: skill.id, versions } };
}

/** What two names are compared by. */
export const nameKey = (name: string) => name.toLowerCase();

/**
 * Why a name can't be used, or null: the player has another activity with it, or the catalog does, with or
 * without its action ("Golf" and "Golf - Driving range").
 */
export function nameProblem(
  name: string,
  taken: { own: readonly string[]; catalog: readonly string[] },
): "TAKEN_BY_OWN" | "IN_CATALOG" | null {
  const key = nameKey(name);
  if (taken.own.some((n) => nameKey(n) === key)) return "TAKEN_BY_OWN";
  const inCatalog = taken.catalog.some((n) => nameKey(activityBaseName(n)) === key || nameKey(n.replaceAll(" - ", " – ")) === key);
  return inCatalog ? "IN_CATALOG" : null;
}

/** Whether the player has room for another. Deleted ones don't count. */
export const hasRoomForOwn = (count: number) => count < OWN_ACTIVITIES.max;

/**
 * Whose 2 rewarded logs a day an activity uses (dayLogRewards). A copy shares them with the activity it
 * copies, and all of a player's standard-amount activities for one skill share theirs, whether or not
 * they've been changed, deleted or made again since (EX-ACT-006).
 */
export function rewardGroup(activity: {
  activityGroup: string;
  ownActivityId: string | null;
  likeGroup: string | null;
  skillId: string;
}): string {
  if (activity.ownActivityId === null) return activity.activityGroup;
  return activity.likeGroup ?? `OWN_SKILL ${activity.skillId}`;
}
