import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import { TITLES } from "./config";
import { isTitleCheckDue, titleChange, titleLogsFrom, titleName, titleSpecialization, titleTierLevel, type SpecializationXp } from "./titles";

const xp = (specialization: string, masteryXp: number, lastLoggedAt = "2027-01-01T12:00:00Z"): SpecializationXp => ({
  specialization,
  masteryXp,
  lastLoggedAt: new Date(lastLoggedAt),
});
const pick = (current: string | null, recent: SpecializationXp[], allTime = recent) =>
  titleSpecialization({ current, recent, allTime });

describe("the title list", () => {
  it("has three different titles for each of the catalog's specializations, and no others", () => {
    const csv = readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8");
    const specializations = new Set(parseActivities(parseCsv(csv)).map((a) => a.specialization));
    expect(Object.keys(TITLES).sort()).toEqual([...specializations].sort());
    const titles = Object.values(TITLES).flat();
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("gives a title's tier at Levels 10, 20 and 30", () => {
    expect([9, 10, 19, 20, 29, 30].map(titleTierLevel)).toEqual([null, 10, 10, 20, 20, 30]);
    expect([10, 20, 30].map((tier) => titleName("Cardio", tier))).toEqual(["Pathfinder", "Long-Strider", "Tireless Strider"]);
    expect(titleName("Cardio", null)).toBeNull();
    expect(titleName(null, 10)).toBeNull();
    expect(titleName("Falconry", 10)).toBeNull();
  });
});

describe("when the title is checked", () => {
  const check = (level: number, checkedOn: string | null, checkedTier: number | null) =>
    isTitleCheckDue({ level, today: "2027-01-02", checkedOn, checkedTier });

  it("checks once a game day, from Level 10", () => {
    expect(check(9, null, null)).toBe(false);
    expect(check(10, null, null)).toBe(true);
    expect(check(10, "2027-01-01", 10)).toBe(true);
    expect(check(12, "2027-01-02", 10)).toBe(false);
  });

  it("checks again the same day when Level 20 or 30 is reached", () => {
    expect(check(20, "2027-01-02", 10)).toBe(true);
    expect(check(20, "2027-01-02", 20)).toBe(false);
  });

  it("counts logs from 90 days ago on", () => {
    expect(titleLogsFrom("2027-04-01")).toBe("2027-01-01");
  });
});

describe("the specialization a title follows", () => {
  it("TC-TITLE-001: the first title follows the most mastery XP", () => {
    expect(pick(null, [xp("Music", 30), xp("Cardio", 20), xp("Music", 10), xp("Cardio", 15)])).toBe("Music");
  });

  it("TC-TITLE-002: another specialization takes over once it has more", () => {
    expect(pick("Music", [xp("Music", 30), xp("Cardio", 31)])).toBe("Cardio");
  });

  it("TC-TITLE-002: the title stays on a tie, and with nothing logged lately", () => {
    expect(pick("Music", [xp("Music", 30), xp("Cardio", 30)])).toBe("Music");
    expect(pick("Music", [xp("Reading", 30), xp("Cardio", 30)])).toBe("Music");
    expect(pick("Cardio", [], [xp("Music", 500)])).toBe("Cardio");
    expect(pick("Cardio", [xp("Music", 0)])).toBe("Cardio");
  });

  it("gives a first title on a tie to the one logged last", () => {
    const tied = [xp("Music", 30, "2027-01-03T12:00:00Z"), xp("Cardio", 30, "2027-01-04T12:00:00Z")];
    expect(pick(null, tied)).toBe("Cardio");
  });

  it("uses every log for a first title only when nothing was logged lately", () => {
    const allTime = [xp("Music", 500), xp("Cardio", 5)];
    expect(pick(null, [], allTime)).toBe("Music");
    expect(pick(null, [xp("Cardio", 5)], allTime)).toBe("Cardio");
    expect(pick(null, [])).toBeNull();
  });
});

describe("what a new title is", () => {
  const title = (specialization: string | null, tier: number) => ({ specialization, title: titleName(specialization, tier) });

  it("is the first, a higher tier of the same one, or another", () => {
    expect(titleChange(title(null, 10), title("Music", 10))).toBe("FIRST");
    expect(titleChange(title("Cardio", 10), title("Cardio", 20))).toBe("HIGHER");
    expect(titleChange(title("Music", 10), title("Cardio", 10))).toBe("NEW");
    expect(titleChange(title("Music", 10), title("Cardio", 20))).toBe("NEW");
  });

  it("is nothing when the title stays, or there's none", () => {
    expect(titleChange(title("Music", 10), title("Music", 10))).toBeNull();
    expect(titleChange(title(null, 10), title(null, 20))).toBeNull();
  });
});
