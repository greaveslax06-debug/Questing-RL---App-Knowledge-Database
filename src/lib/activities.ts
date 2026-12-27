// How activities are listed and how the log form opens. Browser-safe, no game rules.
//
// The player sees each activity once, by its own name (docs/ACTIVITY_CATALOG.md, Logging Flows).
// Behind the scenes it has Light, Moderate and Heavy versions. The amount picks between them
// (`startsAt` is set), or they're different actions, such as golf's putting practice and driving
// range, and the form asks which one was done.

import { activityBaseName } from "./format";
import type { ActivityOption, LastLog } from "./types";

const INTENSITY_ORDER = { LIGHT: 0, MODERATE: 1, HEAVY: 2 } as const;

/** One activity, with its versions from Light to Heavy. */
export type ActivityGroup = { group: string; label: string; skillName: string; versions: ActivityOption[] };

/** Every activity once, in the order they first appear. */
export function groupActivities(activities: readonly ActivityOption[]): ActivityGroup[] {
  const byGroup = new Map<string, ActivityOption[]>();
  for (const a of activities) byGroup.set(a.activityGroup, [...(byGroup.get(a.activityGroup) ?? []), a]);
  return [...byGroup.entries()].map(([group, versions]) => {
    const sorted = [...versions].sort((x, y) => INTENSITY_ORDER[x.intensity] - INTENSITY_ORDER[y.intensity]);
    return { group, label: activityBaseName(sorted[0].name), skillName: sorted[0].skillName, versions: sorted };
  });
}

export const byLabel = (a: ActivityGroup, b: ActivityGroup) => a.label.localeCompare(b.label);

/** An activity's versions from Light to Heavy. */
export function versionsOf(activities: readonly ActivityOption[], activity: ActivityOption): ActivityOption[] {
  return groupActivities(activities.filter((a) => a.activityGroup === activity.activityGroup))[0]?.versions ?? [];
}

/** Whether the amount decides the version, so nothing about versions is asked or shown. */
export const amountPicks = (activity: ActivityOption) => activity.startsAt !== null;

/** What the player calls it: "Run", or "Golf - Driving range" when versions are different actions. */
export function shownName(activity: ActivityOption): string {
  return amountPicks(activity) ? activityBaseName(activity.name) : activity.name;
}

/** Just the action: "Golf - Driving range" -> "Driving range". */
export function actionName(activity: ActivityOption): string {
  return activity.name.split(" - ").slice(1).join(" - ") || activity.name;
}

/**
 * The version an amount makes it, for its safety note and for the seal on a quest card. The
 * server works it out again. `versions` go from Light to Heavy.
 */
export function versionAtAmount(activity: ActivityOption, versions: readonly ActivityOption[], amount: number): ActivityOption {
  if (!amountPicks(activity)) return activity;
  return versions.filter((v) => v.startsAt !== null && v.startsAt <= amount).at(-1) ?? versions[0] ?? activity;
}

/** Which of an activity's versions the log form opens on: the one logged last, or the lightest. */
export function openingVersion(versions: readonly ActivityOption[], lastLogs: readonly LastLog[]): ActivityOption {
  const last = lastLogs.find((l) => versions.some((v) => v.code === l.activityCode));
  return versions.find((v) => v.code === last?.activityCode) ?? versions[0];
}

/**
 * The amount the log form starts with (B-085): the last one logged for the activity, or for the
 * chosen action when its versions are different actions. The first time, it's the smallest
 * usual amount: the Light version's default, or the chosen action's.
 */
export function startingAmount(
  activity: ActivityOption,
  versions: readonly ActivityOption[],
  lastLogs: readonly LastLog[],
): number {
  const same = amountPicks(activity) ? versions : [activity];
  const last = lastLogs.find((l) => same.some((v) => v.code === l.activityCode));
  return Math.min(last?.amount ?? (same[0] ?? activity).defaultAmount, activity.maxAmountPerLog);
}
