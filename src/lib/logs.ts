// Log action inputs, shared by the API routes (validation) and the log screen.
// Browser-safe. The server checks the amount against the activity's own maximum.

import { z } from "zod";

const lateNight = z.enum(["YES", "NO"]);

const activityCode = z.string().regex(/^[A-Z0-9_]{1,40}$/, "Pick an activity from the list.");

const amount = z
  .number({ error: "Enter how much you did." })
  .finite()
  .positive("Enter an amount above zero.")
  .max(100_000, "That amount is too large.");

/** When an activity was done. The server refuses one in the future or on a day that has closed. */
const doneAt = z.iso.datetime({ error: "Pick a time from today.", offset: true }).transform((time) => new Date(time));

/**
 * POST /api/logs: which activity, how much, and when it was done unless that's now. The server
 * decides the date and rewards.
 * `lateNight` answers "It's late. Did this happen on …?"; the server asks it only in the
 * late-night window and ignores it at any other time.
 */
export const createLogInput = z.strictObject({
  activityCode,
  amount,
  doneAt: doneAt.optional(),
  lateNight: lateNight.optional(),
});

/** POST /api/day/end: nothing but the answer to the late-night question, asked in the window. */
export const endDayInput = z.strictObject({ lateNight: lateNight.optional() });

/** Activities one missed-day entry can hold. Keeps a request to a sensible size; not a game rule. */
export const MISSED_DAY_MAX_ACTIVITIES = 30;

/**
 * POST /api/missed-days: which of the listed days (by the id the server gave it, never a
 * date) and everything done that day, saved together.
 */
export const fillMissedDayInput = z.strictObject({
  dayId: z.string().regex(/^[0-9a-f]{32}$/, "Pick a day from the list."),
  activities: z
    .array(z.strictObject({ activityCode, amount }))
    .min(1, "Add at least one activity first.")
    .max(MISSED_DAY_MAX_ACTIVITIES, `One entry holds up to ${MISSED_DAY_MAX_ACTIVITIES} activities.`),
});

/** The most activities that can be added when finishing yesterday (docs/LOGOUT_RITUAL.md). */
export const FINISH_YESTERDAY_MAX_ACTIVITIES = 30;

/** The day the player was asked about, by the id the server gave it, so an old screen can't finish another. */
const yesterdayId = z.string().regex(/^[0-9a-f]{32}$/, "Open yesterday from your character sheet.");

/**
 * POST /api/day/yesterday: everything to add to yesterday, saved together. None is fine: it still
 * finishes the day. An activity without a time counts at the end of that day.
 */
export const finishYesterdayInput = z.strictObject({
  dayId: yesterdayId,
  activities: z
    .array(z.strictObject({ activityCode, amount, doneAt: doneAt.optional() }))
    .max(FINISH_YESTERDAY_MAX_ACTIVITIES, `You can add up to ${FINISH_YESTERDAY_MAX_ACTIVITIES} activities.`),
});

/** POST /api/day/yesterday/skip: puts the question about yesterday away. */
export const skipYesterdayInput = z.strictObject({ dayId: yesterdayId });

/**
 * PATCH /api/logs/[id]: how much it really was, the activity or version it really was, and when
 * it was done. As with a new log, the amount picks the version when the versions add up.
 */
export const correctLogInput = z.strictObject({ activityCode: activityCode.optional(), amount, doneAt: doneAt.optional() });

/** ?confirm=true on PATCH and DELETE: the player saw what the edit takes back (EDIT_WARNING). */
export const EDIT_CONFIRM_PARAM = "confirm";
