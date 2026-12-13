// The character creation intake (docs/CHARACTER_CREATION.md, screens 2 to 4): what the API
// accepts, and the words and weight units the forms show. Browser-safe: nothing here
// imports from src/server. The server checks ages, weights and interests itself
// (src/server/game/intake.ts).

import { z } from "zod";

export const SEXES = ["FEMALE", "MALE", "UNSPECIFIED"] as const;
export type Sex = (typeof SEXES)[number];

export const TRAINING_FREQUENCIES = ["RARELY", "ONE_TO_TWO", "THREE_PLUS"] as const;
export type TrainingFrequency = (typeof TRAINING_FREQUENCIES)[number];

export const EXERCISE_LIMITATIONS = ["YES", "NO", "UNSPECIFIED"] as const;
export type ExerciseLimitation = (typeof EXERCISE_LIMITATIONS)[number];

export const WEIGHT_UNITS = ["lb", "kg"] as const;
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

/** Players pick 1 to 3 interests. Must match INTAKE.maxInterests in config.ts; a test checks it. */
export const MAX_INTERESTS = 3;

export const SEX_LABELS: Record<Sex, string> = {
  FEMALE: "Female",
  MALE: "Male",
  UNSPECIFIED: "Prefer not to say",
};

export const FREQUENCY_LABELS: Record<TrainingFrequency, string> = {
  RARELY: "Rarely or never",
  ONE_TO_TWO: "1 to 2 times a week",
  THREE_PLUS: "3 or more times a week",
};

export const LIMITATION_LABELS: Record<ExerciseLimitation, string> = {
  YES: "Yes",
  NO: "No",
  UNSPECIFIED: "Prefer not to say",
};

/** Shown whenever the exercise limitation answer is Yes. */
export const LIMITATION_NOTE =
  "Before any hard training, check with a doctor or another health professional about what's safe for you. Go at your own pace: gentle days count too.";

export const BIRTH_YEAR_MESSAGE = "Enter the year you were born, such as 1990.";

/** Stops character creation for anyone under 18. */
export const UNDER_AGE_MESSAGE =
  "Questing RL is for adventurers 18 and older, so your story can't begin just yet. We'd love to see you then.";

const birthYear = z.number(BIRTH_YEAR_MESSAGE).int(BIRTH_YEAR_MESSAGE);

const intakeFields = {
  birthYear,
  // null: not answered, or deleted in settings.
  sex: z.enum(SEXES).nullable(),
  weight: z
    .strictObject({
      amount: z.number("Enter your weight as a number.").positive("Enter your weight as a number."),
      unit: z.enum(WEIGHT_UNITS),
    })
    .nullable(),
  strengthFrequency: z.enum(TRAINING_FREQUENCIES, "Choose how often you do strength training."),
  cardioFrequency: z.enum(TRAINING_FREQUENCIES, "Choose how often you do cardio."),
  exerciseLimitation: z.enum(EXERCISE_LIMITATIONS).nullable(),
  /** Specializations from the catalog, such as "Music". */
  interests: z
    .array(z.string().min(1).max(64))
    .min(1, "Choose at least one interest.")
    .max(MAX_INTERESTS, `Choose up to ${MAX_INTERESTS} interests.`)
    .refine((names) => new Set(names).size === names.length, "Each interest can only be chosen once."),
};

/** Every answer, as character creation sends them. Optional answers are null when skipped. */
export const intakeInput = z.strictObject(intakeFields);
export type IntakeInput = z.infer<typeof intakeInput>;

/**
 * PATCH /api/character/intake: the answers to change. Anything left out stays as it is.
 * Optional answers can be deleted with null; required ones can't.
 */
export const intakeChangeInput = z
  .strictObject(intakeFields)
  .partial()
  .refine((v) => Object.values(v).some((answer) => answer !== undefined), "Nothing to change was sent.");
export type IntakeChange = z.infer<typeof intakeChangeInput>;

// ---------------------------------------------------------------------------
// Weight units
// ---------------------------------------------------------------------------

const KG_PER_LB = 0.45359237;

const roundTo = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;

/** A weight in kg as stored: two decimals, so a weight entered in lb reads back the same. */
export function weightToKg(amount: number, unit: WeightUnit): number {
  return roundTo(unit === "kg" ? amount : amount * KG_PER_LB, 2);
}

/** A stored weight in the unit shown, to one decimal. */
export function weightFromKg(kg: number, unit: WeightUnit): number {
  return roundTo(unit === "kg" ? kg : kg / KG_PER_LB, 1);
}

/** Places where people weigh themselves in pounds. Everywhere else starts in kg. */
const POUND_REGIONS: readonly string[] = ["US", "LR", "MM"];

/** The weight unit a device's language setting starts with: "en-US" gives lb, "en-GB" gives kg. */
export function weightUnitForLocale(locale: string | undefined): WeightUnit {
  try {
    const region = locale ? new Intl.Locale(locale).maximize().region : undefined;
    return region && POUND_REGIONS.includes(region) ? "lb" : "kg";
  } catch {
    return "kg";
  }
}

// ---------------------------------------------------------------------------
// Interests and starter skills
// ---------------------------------------------------------------------------

/** One interest the player can pick: a catalog specialization and the skills under it. */
export type InterestOption = { name: string; skills: { id: string; name: string }[] };

/**
 * What the picked interests suggest for the starter skills screen (decided 2026-12-12). An
 * interest with one skill picks it. An interest with several, such as Music, only suggests
 * them, so nobody is given an instrument they don't play.
 */
export function starterSuggestions(
  options: readonly InterestOption[],
  picked: readonly string[],
): { prefilled: string[]; toChoose: InterestOption[] } {
  const interests = picked.flatMap((name) => options.find((o) => o.name === name) ?? []);
  return {
    prefilled: [...new Set(interests.filter((i) => i.skills.length === 1).map((i) => i.skills[0].id))],
    toChoose: interests.filter((i) => i.skills.length > 1),
  };
}

/**
 * The starter skills after the interests changed from suggesting `before` to `after`.
 * Skills the player picked stay, and a suggestion they removed doesn't come back.
 */
export function refillStarterPicks(
  picks: readonly string[],
  before: readonly string[],
  after: readonly string[],
  max: number,
): string[] {
  const kept = picks.filter((id) => !before.includes(id) || after.includes(id));
  const added = after.filter((id) => !before.includes(id) && !kept.includes(id));
  return [...kept, ...added].slice(0, max);
}
