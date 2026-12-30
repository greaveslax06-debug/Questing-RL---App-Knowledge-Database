// The Turn in link (R2.2): /log?activity=FIT_WALK_L&amount=10. The link only fills in the
// log form; the log is saved and checked like any other. A link can also pick one of the earlier
// days the form lists, by the id the server gave it (R12.0). Browser-safe.

import { createLogInput } from "./logs";
import type { ActivityOption } from "./types";

export const TURN_IN_PARAMS = { activity: "activity", amount: "amount", day: "day" } as const;

/** The log screen link for a quest's Turn in button. With `dayId`, for one of the earlier days. */
export function turnInHref(activityCode: string, amount: number, dayId?: string): string {
  const params = new URLSearchParams({ [TURN_IN_PARAMS.activity]: activityCode, [TURN_IN_PARAMS.amount]: String(amount) });
  if (dayId) params.set(TURN_IN_PARAMS.day, dayId);
  return `/log?${params.toString()}`;
}

/** The log screen link that picks an earlier day and leaves the activity to the player. */
export const logForDayHref = (dayId: string) => `/log?${new URLSearchParams({ [TURN_IN_PARAMS.day]: dayId }).toString()}`;

/** The earlier day a link picks, or null when it names none or one that isn't listed any more. */
export function readLogDay<D extends { id: string }>(params: URLSearchParams, days: readonly D[]): D | null {
  return days.find((d) => d.id === params.get(TURN_IN_PARAMS.day)) ?? null;
}

/**
 * Reads a Turn in link. Returns the activity to choose and the amount to fill in, or null
 * when the link has no Turn in, names an activity that can't be logged, or has a bad
 * amount (not a number, zero or less, or above the activity's limit for one log). A
 * null opens the log screen as usual.
 */
export function readTurnIn(
  params: URLSearchParams,
  activities: readonly ActivityOption[],
): { activity: ActivityOption; amount: number } | null {
  const code = params.get(TURN_IN_PARAMS.activity);
  const rawAmount = params.get(TURN_IN_PARAMS.amount);
  if (code === null || rawAmount === null || rawAmount.trim() === "") return null;

  const activity = activities.find((a) => a.code === code && a.loggable);
  if (!activity) return null;

  const amount = Number(rawAmount);
  if (!createLogInput.safeParse({ activityCode: activity.code, amount }).success) return null;
  if (amount > activity.maxAmountPerLog) return null;
  return { activity, amount };
}
