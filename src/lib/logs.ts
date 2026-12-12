// Log action inputs, shared by the API routes (validation) and the log screen.
// Browser-safe. The server checks the amount against the activity's own maximum.

import { z } from "zod";

const lateNight = z.enum(["YES", "NO"]);

const amount = z
  .number({ error: "Enter how much you did." })
  .finite()
  .positive("Enter an amount above zero.")
  .max(100_000, "That amount is too large.");

/**
 * POST /api/logs: which activity and how much. The server decides the date and rewards.
 * `lateNight` answers "It's late. Did this happen on …?"; the server asks it only in the
 * late-night window and ignores it at any other time.
 */
export const createLogInput = z.strictObject({
  activityCode: z.string().regex(/^[A-Z0-9_]{1,40}$/, "Pick an activity from the list."),
  amount,
  lateNight: lateNight.optional(),
});

/** POST /api/day/end: nothing but the answer to the late-night question, asked in the window. */
export const endDayInput = z.strictObject({ lateNight: lateNight.optional() });

/** PATCH /api/logs/[id]: the corrected amount. */
export const correctLogInput = z.strictObject({ amount });

/** ?confirmMasteryLoss=true on PATCH and DELETE: the player saw the mastery-loss warning. */
export const MASTERY_LOSS_CONFIRM_PARAM = "confirmMasteryLoss";
