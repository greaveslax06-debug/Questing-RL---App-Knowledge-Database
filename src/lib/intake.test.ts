import { describe, expect, it } from "vitest";
import {
  intakeChangeInput,
  intakeInput,
  refillStarterPicks,
  starterSuggestions,
  weightFromKg,
  weightToKg,
  weightUnitForLocale,
} from "./intake";

const VALID = {
  birthYear: 1990,
  sex: null,
  weight: null,
  strengthFrequency: "RARELY",
  cardioFrequency: "THREE_PLUS",
  exerciseLimitation: null,
  interests: ["Music"],
};

describe("intake input", () => {
  it("accepts an intake with every optional answer skipped", () => {
    expect(intakeInput.safeParse(VALID).success).toBe(true);
  });

  it("needs the birth year, both frequencies and an interest", () => {
    for (const field of ["birthYear", "strengthFrequency", "cardioFrequency"]) {
      expect(intakeInput.safeParse({ ...VALID, [field]: null }).success, field).toBe(false);
      expect(intakeInput.safeParse({ ...VALID, [field]: undefined }).success, field).toBe(false);
    }
    expect(intakeInput.safeParse({ ...VALID, interests: [] }).success).toBe(false);
  });

  it("takes 1 to 3 interests, each once", () => {
    expect(intakeInput.safeParse({ ...VALID, interests: ["Music", "Reading", "STEM"] }).success).toBe(true);
    expect(intakeInput.safeParse({ ...VALID, interests: ["Music", "Reading", "STEM", "Games"] }).success).toBe(false);
    expect(intakeInput.safeParse({ ...VALID, interests: ["Music", "Music"] }).success).toBe(false);
  });

  it("refuses unknown fields and made-up choices", () => {
    expect(intakeInput.safeParse({ ...VALID, weightKg: 70 }).success).toBe(false);
    expect(intakeInput.safeParse({ ...VALID, cardioFrequency: "DAILY" }).success).toBe(false);
    expect(intakeInput.safeParse({ ...VALID, birthYear: 1990.5 }).success).toBe(false);
    expect(intakeInput.safeParse({ ...VALID, weight: { amount: -1, unit: "kg" } }).success).toBe(false);
    expect(intakeInput.safeParse({ ...VALID, weight: { amount: 11, unit: "stone" } }).success).toBe(false);
  });
});

describe("changing answers", () => {
  it("takes any answers on their own, and null deletes the optional ones", () => {
    expect(intakeChangeInput.safeParse({ birthYear: 1985 }).success).toBe(true);
    expect(intakeChangeInput.safeParse({ sex: null, weight: null, exerciseLimitation: null }).success).toBe(true);
  });

  it("never deletes a required answer, and refuses an empty change", () => {
    expect(intakeChangeInput.safeParse({ birthYear: null }).success).toBe(false);
    expect(intakeChangeInput.safeParse({ strengthFrequency: null }).success).toBe(false);
    expect(intakeChangeInput.safeParse({ interests: [] }).success).toBe(false);
    expect(intakeChangeInput.safeParse({}).success).toBe(false);
  });
});

describe("weight units", () => {
  it("stores kg, and a weight entered in lb reads back the same", () => {
    expect(weightToKg(70, "kg")).toBe(70);
    expect(weightToKg(180, "lb")).toBe(81.65);
    for (let lb = 80; lb <= 400; lb += 0.5) expect(weightFromKg(weightToKg(lb, "lb"), "lb")).toBe(lb);
  });

  it("starts with the unit of the device's region", () => {
    expect(weightUnitForLocale("en-US")).toBe("lb");
    expect(weightUnitForLocale("es-US")).toBe("lb");
    expect(weightUnitForLocale("en-GB")).toBe("kg");
    expect(weightUnitForLocale("fr-FR")).toBe("kg");
    expect(weightUnitForLocale(undefined)).toBe("kg");
    expect(weightUnitForLocale("not a locale")).toBe("kg");
  });
});

describe("starter skills from interests", () => {
  const OPTIONS = [
    { name: "Reading", skills: [{ id: "reading", name: "Reading" }] },
    { name: "Cardio", skills: [{ id: "endurance", name: "Endurance" }] },
    { name: "Outdoor Training", skills: [{ id: "endurance", name: "Endurance" }] },
    { name: "Music", skills: [{ id: "guitar", name: "Guitar" }, { id: "piano", name: "Piano" }] },
  ];

  it("picks the skill of a one-skill interest and only suggests the rest", () => {
    const result = starterSuggestions(OPTIONS, ["Music", "Reading"]);
    expect(result.prefilled).toEqual(["reading"]);
    expect(result.toChoose.map((i) => i.name)).toEqual(["Music"]);
  });

  it("picks a skill two interests share once", () => {
    expect(starterSuggestions(OPTIONS, ["Cardio", "Outdoor Training"]).prefilled).toEqual(["endurance"]);
  });

  it("ignores an interest that isn't in the catalog", () => {
    expect(starterSuggestions(OPTIONS, ["Alchemy"])).toEqual({ prefilled: [], toChoose: [] });
  });

  it("keeps the player's own picks when the interests change", () => {
    // Reading was pre-filled, Guitar picked by hand; the interests change to Cardio.
    expect(refillStarterPicks(["reading", "guitar"], ["reading"], ["endurance"], 5)).toEqual(["guitar", "endurance"]);
  });

  it("doesn't bring back a suggestion the player removed", () => {
    expect(refillStarterPicks([], ["reading"], ["reading"], 5)).toEqual([]);
  });

  it("never goes past the starter slots", () => {
    expect(refillStarterPicks(["a", "b", "c", "d", "e"], [], ["reading"], 5)).toEqual(["a", "b", "c", "d", "e"]);
  });
});
