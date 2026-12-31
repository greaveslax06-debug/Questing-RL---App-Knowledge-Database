// Activities a player creates (docs/ACTIVITY_CATALOG.md, Your Own Activities; R12.2 of
// docs/IMPLEMENTATION_SPEC.md): what the app sends, and the words the screens show. Browser-safe. The app
// sends only the name, what it's like or its skill, and how it compares. The server works out the rest.

import { z } from "zod";
import { SLEEP_SKILL } from "./sleep";
import type { ActivityOption } from "./types";

/** Must match the OwnDifficulty enum in prisma/schema.prisma; the build checks it. */
export const OWN_DIFFICULTIES = ["EASIER", "SAME", "HARDER"] as const;
export type OwnDifficulty = (typeof OWN_DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Record<OwnDifficulty, string> = {
  EASIER: "Easier",
  SAME: "About the same",
  HARDER: "Harder",
};

/** Input limit, not a game rule: keeps names readable on cards. */
export const OWN_NAME_MAX_LENGTH = 40;

const NAME_MESSAGE = "Give your activity a name.";

/**
 * A name as it's saved: one line, with single spaces. A spaced hyphen becomes a dash, because the
 * catalog uses the hyphen between an activity and its version (activityBaseName).
 */
export function cleanOwnName(name: string): string {
  return name
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replaceAll(" - ", " – ");
}

const name = z
  .string(NAME_MESSAGE)
  .max(400, `Use up to ${OWN_NAME_MAX_LENGTH} characters.`)
  .transform(cleanOwnName)
  .pipe(
    z
      .string()
      .max(OWN_NAME_MAX_LENGTH, `Use up to ${OWN_NAME_MAX_LENGTH} characters.`)
      .regex(/[\p{L}\p{N}]/u, NAME_MESSAGE),
  );

const skillId = z.string().min(1).max(64);

/**
 * POST /api/own-activities and PATCH /api/own-activities/[id]: like an activity in the catalog (its group),
 * maybe with another skill, or like nothing, with a skill for standard amounts. Anything else sent along,
 * such as XP or amounts, is dropped here and never used.
 */
export const ownActivityInput = z.union(
  [
    z.object({
      name,
      like: z.string().regex(/^[A-Z0-9_]{1,40}$/),
      difficulty: z.enum(OWN_DIFFICULTIES),
      skillId: skillId.optional(),
    }),
    z.object({ name, like: z.undefined().optional(), skillId }),
  ],
  // Both kinds need a name, so a bad one is what to talk about first.
  { error: (issue) => (name.safeParse((issue.input as { name?: unknown } | null)?.name).success ? "Choose what it's like, or its skill." : NAME_MESSAGE) },
);
export type OwnActivityInput = z.infer<typeof ownActivityInput>;

/** An own activity's id (an unknown one answers "not found"). */
export const ownActivityIdParam = z.string().min(1).max(64);

/** ?confirm=true on PATCH and DELETE: the player saw that its quest will be dropped (OWN_QUEST_WARNING). */
export const OWN_CONFIRM_PARAM = "confirm";

export type SkillChoice = { id: string; name: string; category: ActivityOption["category"] };

/** The skills the catalog's activities train, by name. */
export function skillsOf(activities: readonly ActivityOption[]): SkillChoice[] {
  const byId = new Map(activities.map((a) => [a.skillId, { id: a.skillId, name: a.skillName, category: a.category }]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether an activity with standard amounts can train a skill: any but Sleep, which has its check-in. */
export const canTrainByStandard = (skill: { name: string }) => skill.name !== SLEEP_SKILL;
