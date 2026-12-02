import { describe, expect, it } from "vitest";
import { createCharacterInput } from "./character";

const VALID = {
  name: "  Aria the Bold  ",
  starterSkillIds: ["s1", "s2", "s3"],
  timeZone: "America/New_York",
  bedtime: "23:00",
  wakeTime: "07:00",
};

describe("character creation input", () => {
  it("accepts a complete character and trims the name", () => {
    const result = createCharacterInput.safeParse(VALID);
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe("Aria the Bold");
  });

  it("requires a name", () => {
    expect(createCharacterInput.safeParse({ ...VALID, name: "   " }).success).toBe(false);
  });

  it("caps the name length", () => {
    expect(createCharacterInput.safeParse({ ...VALID, name: "x".repeat(31) }).success).toBe(false);
  });

  it("EX-SEC-004: keeps markup in a name as plain text", () => {
    const result = createCharacterInput.safeParse({ ...VALID, name: "<script>alert(1)</script>" });
    // Accepted as text; React escapes it when shown, so no script runs.
    expect(result.data?.name).toBe("<script>alert(1)</script>");
  });

  it("takes 1 to 5 starter skills, each once", () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => "s" + i);
    expect(createCharacterInput.safeParse({ ...VALID, starterSkillIds: ids(1) }).success).toBe(true);
    expect(createCharacterInput.safeParse({ ...VALID, starterSkillIds: ids(5) }).success).toBe(true);
    expect(createCharacterInput.safeParse({ ...VALID, starterSkillIds: [] }).success).toBe(false);
    expect(createCharacterInput.safeParse({ ...VALID, starterSkillIds: ids(6) }).success).toBe(false);
    expect(createCharacterInput.safeParse({ ...VALID, starterSkillIds: ["s1", "s1"] }).success).toBe(false);
  });

  it("refuses unknown fields", () => {
    // The server decides XP; a client can't send it.
    expect(createCharacterInput.safeParse({ ...VALID, totalXp: 9999 }).success).toBe(false);
  });

  it("accepts named time zones and refuses offsets and made-up names", () => {
    expect(createCharacterInput.safeParse({ ...VALID, timeZone: "UTC" }).success).toBe(true);
    expect(createCharacterInput.safeParse({ ...VALID, timeZone: "Asia/Kolkata" }).success).toBe(true);
    expect(createCharacterInput.safeParse({ ...VALID, timeZone: "+05:00" }).success).toBe(false);
    expect(createCharacterInput.safeParse({ ...VALID, timeZone: "Mars/Olympus_Mons" }).success).toBe(false);
  });

  it("checks the sleep schedule times", () => {
    expect(createCharacterInput.safeParse({ ...VALID, bedtime: "24:00" }).success).toBe(false);
    expect(createCharacterInput.safeParse({ ...VALID, bedtime: "9:00" }).success).toBe(false);
    expect(createCharacterInput.safeParse({ ...VALID, bedtime: "07:00" }).success).toBe(false);
    // Overnight and daytime sleepers are both fine.
    expect(createCharacterInput.safeParse({ ...VALID, bedtime: "09:00", wakeTime: "17:00" }).success).toBe(true);
  });
});
