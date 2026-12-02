// Character creation input, shared by the API route (validation) and the form (hints).
// Browser-safe: nothing here imports from src/server.

import { z } from "zod";

/** Input limit, not a game rule: keeps names readable on the character sheet. */
export const CHARACTER_NAME_MAX_LENGTH = 30;

const timeOfDay = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 23:00.");

function isNamedTimeZone(value: string): boolean {
  // Named zones only ("America/New_York", "UTC"), never offsets like "+05:00".
  if (!/^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+)*$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const skillId = z.string().min(1).max(64);

export const createCharacterInput = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, "Your character needs a name.")
      .max(CHARACTER_NAME_MAX_LENGTH, `Keep the name to ${CHARACTER_NAME_MAX_LENGTH} characters or fewer.`),
    // One starter skill per category, keyed by category so the shape enforces it.
    starterSkills: z.strictObject({
      FITNESS: skillId,
      HEALTH: skillId,
      CAREER: skillId,
      EDUCATION: skillId,
      HOBBIES: skillId,
    }),
    timeZone: z.string().max(64).refine(isNamedTimeZone, "Pick a time zone from the list."),
    bedtime: timeOfDay,
    wakeTime: timeOfDay,
  })
  .refine((v) => v.bedtime !== v.wakeTime, {
    message: "Bedtime and wake time can't be the same.",
    path: ["wakeTime"],
  });

export type CreateCharacterInput = z.infer<typeof createCharacterInput>;
