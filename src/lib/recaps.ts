import { z } from "zod";

/** POST /api/recaps: the recap the player closed, by its level. */
export const closeRecapInput = z.strictObject({ level: z.number().int().positive().max(30) });
