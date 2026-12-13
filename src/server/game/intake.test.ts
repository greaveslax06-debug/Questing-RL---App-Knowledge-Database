import { describe, expect, it } from "vitest";
import { MAX_INTERESTS, type IntakeInput } from "@/lib/intake";
import { INTAKE } from "./config";
import { NO_ANSWERS, birthYearRange, changeIntake, isIntakeComplete } from "./intake";

const CATALOG = new Set(["Music", "Reading", "Cardio"]);
const TODAY = "2026-12-12";
const FULL: IntakeInput = {
  birthYear: 1990,
  sex: "FEMALE",
  weight: { amount: 150, unit: "lb" },
  strengthFrequency: "RARELY",
  cardioFrequency: "ONE_TO_TWO",
  exerciseLimitation: "NO",
  interests: ["Music", "Reading"],
};

const answer = (change: Parameters<typeof changeIntake>[0]["change"], current = NO_ANSWERS, today = TODAY) =>
  changeIntake({ current, change, today, catalog: CATALOG });

function saved() {
  const result = answer(FULL);
  if (!result.ok) throw new Error(result.reason);
  return result.answers;
}

describe("the age check", () => {
  it("lets in anyone who turns 18 this year, and nobody younger", () => {
    expect(birthYearRange(TODAY).latest).toBe(2008);
    expect(answer({ ...FULL, birthYear: 2008 }).ok).toBe(true);
    expect(answer({ ...FULL, birthYear: 2009 })).toEqual({ ok: false, reason: "UNDER_AGE" });
  });

  it("follows the player's game date, not the server's year", () => {
    expect(answer({ ...FULL, birthYear: 2009 }, NO_ANSWERS, "2026-12-31").ok).toBe(false);
    expect(answer({ ...FULL, birthYear: 2009 }, NO_ANSWERS, "2027-01-01").ok).toBe(true);
  });

  it("takes a year nobody could be born in as a slip, not as being under 18", () => {
    for (const birthYear of [199, 1905, 2027, 19900]) {
      expect(answer({ ...FULL, birthYear }), String(birthYear)).toEqual({ ok: false, reason: "BIRTH_YEAR" });
    }
    expect(answer({ ...FULL, birthYear: 1906 }).ok).toBe(true);
  });

  it("also covers a birth year changed in settings", () => {
    expect(answer({ birthYear: 2015 }, saved())).toEqual({ ok: false, reason: "UNDER_AGE" });
  });
});

describe("answering the intake", () => {
  it("allows the form's limit to match the interests setting", () => {
    expect(MAX_INTERESTS).toBe(INTAKE.maxInterests);
  });

  it("saves every answer, with the weight in kg", () => {
    const answers = saved();
    expect(answers).toMatchObject({ birthYear: 1990, sex: "FEMALE", weightKg: 68.04, interests: ["Music", "Reading"] });
    expect(isIntakeComplete(answers)).toBe(true);
  });

  it("is complete without the optional answers", () => {
    const result = answer({ ...FULL, sex: null, weight: null, exerciseLimitation: null });
    expect(result).toMatchObject({ ok: true, answers: { sex: null, weightKg: null, exerciseLimitation: null } });
  });

  it("refuses a first answer that leaves out a required one", () => {
    expect(answer({ birthYear: 1990 })).toEqual({ ok: false, reason: "INCOMPLETE" });
    expect(answer({ ...FULL, interests: undefined })).toEqual({ ok: false, reason: "INCOMPLETE" });
  });

  it("refuses interests outside the catalog and weights nobody has", () => {
    expect(answer({ ...FULL, interests: ["Alchemy"] })).toEqual({ ok: false, reason: "UNKNOWN_INTEREST" });
    expect(answer({ ...FULL, weight: { amount: 5, unit: "kg" } })).toEqual({ ok: false, reason: "WEIGHT" });
    expect(answer({ ...FULL, weight: { amount: 5000, unit: "lb" } })).toEqual({ ok: false, reason: "WEIGHT" });
  });
});

describe("changing answers later", () => {
  it("changes only what was sent", () => {
    expect(answer({ cardioFrequency: "THREE_PLUS" }, saved())).toMatchObject({
      ok: true,
      changed: true,
      trainingChanged: true,
      interestsChanged: false,
      answers: { birthYear: 1990, strengthFrequency: "RARELY", cardioFrequency: "THREE_PLUS", weightKg: 68.04 },
    });
  });

  it("deletes the optional answers without touching the training answers", () => {
    expect(answer({ sex: null, weight: null, exerciseLimitation: null }, saved())).toMatchObject({
      ok: true,
      changed: true,
      trainingChanged: false,
      answers: { sex: null, weightKg: null, exerciseLimitation: null, birthYear: 1990 },
    });
  });

  it("says when nothing changed", () => {
    expect(answer(FULL, saved())).toMatchObject({ ok: true, changed: false, trainingChanged: false });
  });

  it("keeps an interest the catalog has since dropped until the interests are changed", () => {
    const current = { ...saved(), interests: ["Alchemy"] };
    expect(answer({ birthYear: 1991 }, current)).toMatchObject({ ok: true, answers: { interests: ["Alchemy"] } });
    expect(answer({ interests: ["Alchemy", "Music"] }, current)).toEqual({ ok: false, reason: "UNKNOWN_INTEREST" });
  });
});
