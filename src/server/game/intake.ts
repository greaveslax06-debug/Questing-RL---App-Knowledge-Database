// The character creation intake's rules (docs/CHARACTER_CREATION.md, screens 2 to 4): who
// can play, which answers are believable, and what changing an answer does.

import type { IntakeAnswers, YearRange } from "@/lib/types";
import { weightToKg, type IntakeChange } from "@/lib/intake";
import { INTAKE } from "./config";
import type { GameDate } from "./gameDay";

/** A character that hasn't answered the intake. */
export const NO_ANSWERS: IntakeAnswers = {
  birthYear: null,
  sex: null,
  weightKg: null,
  strengthFrequency: null,
  cardioFrequency: null,
  exerciseLimitation: null,
  interests: [],
};

/**
 * The birth years the game accepts on a game date. Only the year is asked, so anyone who
 * turns 18 during that year is let in (decided 2026-12-12).
 */
export function birthYearRange(today: GameDate): YearRange {
  const year = Number(today.slice(0, 4));
  return { earliest: year - INTAKE.maximumAge, latest: year - INTAKE.minimumAge };
}

/** Every required answer is in. Until then the sheet shows the "Complete your character" card. */
export function isIntakeComplete(a: IntakeAnswers): boolean {
  return a.birthYear !== null && a.strengthFrequency !== null && a.cardioFrequency !== null && a.interests.length > 0;
}

export type IntakeRefusal = "UNDER_AGE" | "BIRTH_YEAR" | "WEIGHT" | "UNKNOWN_INTEREST" | "INCOMPLETE";

export type IntakeResult =
  | {
      ok: true;
      answers: IntakeAnswers;
      changed: boolean;
      /** The interests changed, in which ones or in their order. */
      interestsChanged: boolean;
      /** An answer that sets the player's training load changed. It counts from today on. */
      trainingChanged: boolean;
    }
  | { ok: false; reason: IntakeRefusal };

/**
 * The answers after a change, or why it's refused. A change can't leave a required answer
 * empty, so a character answering for the first time sends them all at once.
 */
export function changeIntake(params: {
  current: IntakeAnswers;
  change: IntakeChange;
  today: GameDate;
  /** The catalog's specializations. Only needed when the change has interests. */
  catalog: ReadonlySet<string>;
}): IntakeResult {
  const { current, change, today, catalog } = params;

  if (change.birthYear !== undefined) {
    const years = birthYearRange(today);
    const thisYear = years.latest + INTAKE.minimumAge;
    if (change.birthYear > thisYear || change.birthYear < years.earliest) return { ok: false, reason: "BIRTH_YEAR" };
    if (change.birthYear > years.latest) return { ok: false, reason: "UNDER_AGE" };
  }

  let weightKg = current.weightKg;
  if (change.weight !== undefined) {
    weightKg = change.weight === null ? null : weightToKg(change.weight.amount, change.weight.unit);
    if (weightKg !== null && (weightKg < INTAKE.minimumWeightKg || weightKg > INTAKE.maximumWeightKg)) {
      return { ok: false, reason: "WEIGHT" };
    }
  }

  const interests = change.interests ?? current.interests;
  if (change.interests && !change.interests.every((name) => catalog.has(name))) {
    return { ok: false, reason: "UNKNOWN_INTEREST" };
  }

  const answers: IntakeAnswers = {
    birthYear: change.birthYear ?? current.birthYear,
    sex: change.sex === undefined ? current.sex : change.sex,
    weightKg,
    strengthFrequency: change.strengthFrequency ?? current.strengthFrequency,
    cardioFrequency: change.cardioFrequency ?? current.cardioFrequency,
    exerciseLimitation: change.exerciseLimitation === undefined ? current.exerciseLimitation : change.exerciseLimitation,
    interests,
  };
  if (!isIntakeComplete(answers)) return { ok: false, reason: "INCOMPLETE" };

  const interestsChanged =
    interests.length !== current.interests.length || interests.some((name, i) => name !== current.interests[i]);
  const trainingChanged =
    answers.birthYear !== current.birthYear ||
    answers.strengthFrequency !== current.strengthFrequency ||
    answers.cardioFrequency !== current.cardioFrequency;
  const changed =
    interestsChanged ||
    trainingChanged ||
    answers.sex !== current.sex ||
    answers.weightKg !== current.weightKg ||
    answers.exerciseLimitation !== current.exerciseLimitation;

  return { ok: true, answers, changed, interestsChanged, trainingChanged };
}
