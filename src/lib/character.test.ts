import { describe, expect, it } from "vitest";
import { createCharacterInput } from "./character";

const VALID = {
  name: "  Aria the Bold  ",
  starterSkills: {
    FITNESS: "s1",
    HEALTH: "s2",
    CAREER: "s3",
    EDUCATION: "s4",
    HOBBIES: "s5",
  },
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

  it("needs a starter skill for every category", () => {
    const four: Partial<typeof VALID.starterSkills> = { ...VALID.starterSkills };
    delete four.HOBBIES;
    expect(createCharacterInput.safeParse({ ...VALID, starterSkills: four }).success).toBe(false);
  });

  it("refuses a sixth skill or unknown fields", () => {
    expect(
      createCharacterInput.safeParse({
        ...VALID,
        starterSkills: { ...VALID.starterSkills, EXTRA: "s6" },
      }).success,
    ).toBe(false);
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
