import { z } from "zod";

/** POST /api/focus: the quests to focus on today. The server checks how many there can be. */
export const focusInput = z.strictObject({ questIds: z.array(z.string().min(1).max(64)).max(20) });
