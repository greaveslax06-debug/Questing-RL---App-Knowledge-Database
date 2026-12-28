// Character creation input, shared by the API route (validation) and the form (hints).
// Browser-safe: nothing here imports from src/server.

import { z } from "zod";
import { avatarChoice } from "./avatars";
import { intakeInput } from "./intake";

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

const timeZone = z.string().max(64).refine(isNamedTimeZone, "Pick a time zone from the list.");

/**
 * The request header that carries the device's time zone when the character sheet loads
 * (R4.2). A header rather than a link parameter, so another site can't change it with a link.
 */
export const TIME_ZONE_HEADER = "X-Time-Zone";

/** The device's time zone, or null when it's missing or isn't a named zone (then it's ignored). */
export function readDeviceTimeZone(header: string | null): string | null {
  const parsed = timeZone.safeParse(header);
  return parsed.success ? parsed.data : null;
}

const skillId = z.string().min(1).max(64);

/**
 * Starter skills: at least 1 and at most the 5 starter skill slots, from any categories
 * (decided 2026-12-02). Must match SLOTS.skillBase in src/server/game/config.ts; a test
 * checks it.
 */
export const MAX_STARTER_SKILLS = 5;

export const createCharacterInput = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, "Your character needs a name.")
      .max(CHARACTER_NAME_MAX_LENGTH, `Keep the name to ${CHARACTER_NAME_MAX_LENGTH} characters or fewer.`),
    /** Only which one: its look follows the level. */
    avatar: avatarChoice,
    starterSkillIds: z
      .array(skillId)
      .min(1, "Choose at least one starter skill.")
      .max(MAX_STARTER_SKILLS, `Choose up to ${MAX_STARTER_SKILLS} starter skills.`)
      .refine((ids) => new Set(ids).size === ids.length, "Each starter skill can only be chosen once."),
    /** Screens 2 to 4: about you, how active you are and your interests. */
    intake: intakeInput,
    timeZone,
    bedtime: timeOfDay,
    wakeTime: timeOfDay,
  })
  .refine((v) => v.bedtime !== v.wakeTime, {
    message: "Bedtime and wake time can't be the same.",
    path: ["wakeTime"],
  });

export type CreateCharacterInput = z.infer<typeof createCharacterInput>;

/**
 * POST /api/skill-slots: put a skill in an empty skill slot. PATCH: swap a filled slot's skill for
 * another. The server checks the slot is unlocked, and that a swap is open.
 */
export const skillSlotInput = z.strictObject({
  slotIndex: z.number().int().min(0).max(63),
  skillId,
});

/**
 * PATCH /api/character/settings: a new sleep schedule, which applies straight away. The
 * time zone isn't a setting: it follows the player's device.
 */
export const daySettingsInput = z
  .strictObject({
    bedtime: timeOfDay,
    wakeTime: timeOfDay,
  })
  .refine((v) => v.bedtime !== v.wakeTime, {
    message: "Bedtime and wake time can't be the same.",
    path: ["wakeTime"],
  });

export type DaySettingsInput = z.infer<typeof daySettingsInput>;
