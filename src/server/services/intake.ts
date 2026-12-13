import "server-only";
import type { Prisma } from "@prisma/client";
import { BIRTH_YEAR_MESSAGE, UNDER_AGE_MESSAGE } from "@/lib/intake";
import type { IntakeAnswers, IntakeView, YearRange } from "@/lib/types";
import { prisma } from "@/server/db";
import { calendarDateIn, type GameDate } from "@/server/game/gameDay";
import { birthYearRange, isIntakeComplete, type IntakeRefusal } from "@/server/game/intake";
import type { ServiceError } from "@/server/services/character";
import { dayState } from "@/server/services/day";

// Loading and storing the character creation intake (docs/CHARACTER_CREATION.md), shared by
// character creation, the character sheet and settings. The answers are health-related:
// they're only ever returned to the player they belong to, and never logged.

/** The relation a character needs loaded for `intakeAnswers`. */
export const INTAKE_INCLUDE = {
  interests: { select: { specialization: true }, orderBy: { position: "asc" } },
} as const satisfies Prisma.CharacterInclude;

type IntakeRow = Omit<IntakeAnswers, "interests"> & { interests: { specialization: string }[] };

export function intakeAnswers(c: IntakeRow): IntakeAnswers {
  return {
    birthYear: c.birthYear,
    sex: c.sex,
    weightKg: c.weightKg,
    strengthFrequency: c.strengthFrequency,
    cardioFrequency: c.cardioFrequency,
    exerciseLimitation: c.exerciseLimitation,
    interests: c.interests.map((i) => i.specialization),
  };
}

export function intakeView(c: IntakeRow, today: GameDate): IntakeView {
  const answers = intakeAnswers(c);
  return { complete: isIntakeComplete(answers), answers, birthYears: birthYearRange(today) };
}

/** The signed-in player's answers, or null when they have no character. */
export async function getIntake(userId: string, now: Date): Promise<IntakeView | null> {
  const character = await prisma.character.findUnique({
    where: { userId },
    include: INTAKE_INCLUDE,
  });
  return character && intakeView(character, dayState(character, now).gameDate);
}

/**
 * The birth years the creation form accepts. The player's time zone isn't known until they
 * send it, so this uses the zone where each new year starts first: the form never turns
 * away someone the server would let in. The server checks again with their own date.
 */
export function birthYearsForCreation(now: Date): YearRange {
  return birthYearRange(calendarDateIn(now, "Pacific/Kiritimati"));
}

/** The answers stored on the character itself. Interests have their own rows. */
export function intakeColumns(a: IntakeAnswers) {
  return {
    birthYear: a.birthYear,
    sex: a.sex,
    weightKg: a.weightKg,
    strengthFrequency: a.strengthFrequency,
    cardioFrequency: a.cardioFrequency,
    exerciseLimitation: a.exerciseLimitation,
  };
}

/** The answers that set training load, kept with the game date they count from. */
export function trainingColumns(a: IntakeAnswers) {
  if (a.birthYear === null || a.strengthFrequency === null || a.cardioFrequency === null) {
    throw new Error("Training answers saved before the intake was complete");
  }
  return { birthYear: a.birthYear, strengthFrequency: a.strengthFrequency, cardioFrequency: a.cardioFrequency };
}

export function interestRows(a: IntakeAnswers, now: Date) {
  return a.interests.map((specialization, position) => ({ specialization, position, pickedAt: now }));
}

const PROBLEMS: Record<IntakeRefusal, string> = {
  UNDER_AGE: UNDER_AGE_MESSAGE,
  BIRTH_YEAR: BIRTH_YEAR_MESSAGE,
  WEIGHT: "That weight doesn't look right. Check the number and whether it's in lb or kg.",
  UNKNOWN_INTEREST: "Choose your interests from the list.",
  INCOMPLETE: "A few answers are still missing. Your birth year, how active you are and at least one interest are needed.",
};

export function intakeProblem(reason: IntakeRefusal): ServiceError {
  return { ok: false, status: 400, code: `INTAKE_${reason}`, message: PROBLEMS[reason] };
}
