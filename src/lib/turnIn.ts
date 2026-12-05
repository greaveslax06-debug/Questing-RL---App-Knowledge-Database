// The Turn in link (R2.2): /log?activity=FIT_WALK_L&amount=10. The link only fills in the
// log form; the log is saved and checked like any other. Browser-safe.

import { createLogInput } from "./logs";
import type { ActivityOption } from "./types";

export const TURN_IN_PARAMS = { activity: "activity", amount: "amount" } as const;

/** The log screen link for a quest's Turn in button. */
export function turnInHref(activityCode: string, amount: number): string {
  const params = new URLSearchParams({ [TURN_IN_PARAMS.activity]: activityCode, [TURN_IN_PARAMS.amount]: String(amount) });
  return `/log?${params.toString()}`;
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
