import { z } from "zod";

// Inputs for the quest offer routes. The client sends only which card; the server
// decides everything else.

/** Body of POST /api/offers/[id]/pick and /reroll. */
export const cardChoiceInput = z.strictObject({
  position: z.number().int().min(0).max(7),
});

/** Offer ids (an unknown id answers "not found"). */
export const offerIdParam = z.string().min(1).max(64);
