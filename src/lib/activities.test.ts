import { describe, expect, it } from "vitest";
import { catalogOptions } from "./catalogOptions.fixture";
import { actionName, groupActivities, openingVersion, shownName, startingAmount, versionAtAmount, versionsOf } from "./activities";

const CATALOG = catalogOptions();
const option = (code: string) => CATALOG.find((a) => a.code === code)!;
const versions = (code: string) => versionsOf(CATALOG, option(code));

describe("one entry per activity (B-084)", () => {
  it("lists each activity once, by its own name", () => {
    const groups = groupActivities(CATALOG);
    expect(groups.length).toBe(new Set(CATALOG.map((a) => a.activityGroup)).size);
    expect(groups.filter((g) => g.label === "Physical therapy")).toHaveLength(1);
    expect(groups.find((g) => g.group === "FIT_RUN")!.versions.map((v) => v.intensity)).toEqual(["LIGHT", "MODERATE", "HEAVY"]);
  });

  it("names the action only when versions are different ones", () => {
    expect(shownName(option("FIT_GYM_H"))).toBe("Weight training");
    expect(shownName(option("HOB_GOLF_M"))).toBe("Golf - Driving range");
    expect(actionName(option("HOB_GOLF_M"))).toBe("Driving range");
  });

  it("never shows Light, Moderate or Heavy for any activity in the catalog", () => {
    // Morning light is an activity's own name.
    const tagged = CATALOG.map(shownName).filter((name) => /\b(light|moderate|heavy)\b/i.test(name));
    expect(new Set(tagged)).toEqual(new Set(["Morning light"]));
  });

  it("follows the amount for the safety note", () => {
    const at = (amount: number) => versionAtAmount(option("FIT_RUN_L"), versions("FIT_RUN_L"), amount).code;
    expect([5, 15, 30, 59, 60].map(at)).toEqual(["FIT_RUN_L", "FIT_RUN_L", "FIT_RUN_M", "FIT_RUN_M", "FIT_RUN_H"]);
    expect(versionAtAmount(option("HOB_GOLF_L"), versions("HOB_GOLF_L"), 300).code).toBe("HOB_GOLF_L");
  });
});

describe("how the log form opens (B-085)", () => {
  const start = (code: string, lastLogs: { activityCode: string; amount: number }[]) =>
    startingAmount(option(code), versions(code), lastLogs);

  it("TC-LOG-007: starts with the last amount of the activity, in any version", () => {
    const lastLogs = [
      { activityCode: "FIT_RUN_L", amount: 10 },
      { activityCode: "FIT_RUN_H", amount: 75 },
    ];
    expect(start("FIT_RUN_L", lastLogs)).toBe(10);
    expect(start("FIT_RUN_H", lastLogs)).toBe(10);
  });

  it("TC-LOG-007: starts a first log at the smallest usual amount", () => {
    expect(start("FIT_RUN_H", [])).toBe(15);
    expect(start("HOB_GOLF_H", [])).toBe(240);
  });

  it("remembers each action's own amount, and opens on the one logged last", () => {
    const lastLogs = [
      { activityCode: "HOB_GOLF_M", amount: 50 },
      { activityCode: "HOB_GOLF_L", amount: 25 },
    ];
    expect([start("HOB_GOLF_L", lastLogs), start("HOB_GOLF_M", lastLogs), start("HOB_GOLF_H", lastLogs)]).toEqual([25, 50, 240]);
    expect(openingVersion(versions("HOB_GOLF_L"), lastLogs).code).toBe("HOB_GOLF_M");
    expect(openingVersion(versions("HOB_GOLF_L"), []).code).toBe("HOB_GOLF_L");
  });

  it("never starts above what one log can hold", () => {
    expect(start("FIT_RUN_L", [{ activityCode: "FIT_RUN_L", amount: 9999 }])).toBe(300);
  });
});
