import { z } from "zod";

// Inputs for the quest offer routes. The client sends only which card; the server
// decides everything else.

/** Body of POST /api/offers/[id]/pick and /reroll. */
export const cardChoiceInput = z.strictObject({
  position: z.number().int().min(0).max(7),
});

/** Offer ids (an unknown id answers "not found"). */
export const offerIdParam = z.string().min(1).max(64);

/**
 * Body of POST /api/quests/new-day: keep or swap for each unfinished quest in today's
 * new-day choice. A quest left out is kept.
 */
export const newDayChoiceInput = z.strictObject({
  choices: z
    .array(z.strictObject({ questId: z.string().min(1).max(64), choice: z.enum(["KEEP", "SWAP"]) }))
    .max(16),
});
