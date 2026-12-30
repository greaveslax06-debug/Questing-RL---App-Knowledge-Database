import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseActivities } from "../catalog/catalog";
import { parseCsv } from "../catalog/csv";
import { logLoad } from "./attributes";
import {
  checkLogAmount,
  correctionBlock,
  dayLogRewards,
  isLoggableActivity,
  rewardLimits,
  type DayLog,
} from "./logging";
import { nextVersion, versionForAmount, versionStarts, versionsByAmount } from "./versions";

// The real catalog, by activity.
const CATALOG = parseActivities(
  parseCsv(readFileSync(join(process.cwd(), "prisma", "data", "activities.csv"), "utf8")),
);
const versionsOf = (group: string) => CATALOG.filter((a) => a.activityGroup === group);
const activity = (code: string) => CATALOG.find((a) => a.code === code)!;

describe("the amount picks the version", () => {
  /** The version a request for `code` is saved as. */
  const saved = (code: string, amount: number) =>
    versionForAmount(activity(code), versionsOf(activity(code).activityGroup), amount).code;
  const load = (code: string, amount: number) => {
    const version = activity(saved(code, amount));
    return logLoad({ ...version, amount, next: nextVersion(version.code, versionsOf(version.activityGroup)) });
  };

  it("picks the heaviest version whose default was reached, and Light below them all", () => {
    expect([20, 30, 44, 45, 59, 60, 180].map((minutes) => saved("FIT_GYM_L", minutes))).toEqual([
      "FIT_GYM_L",
      "FIT_GYM_L",
      "FIT_GYM_L",
      "FIT_GYM_M",
      "FIT_GYM_M",
      "FIT_GYM_H",
      "FIT_GYM_H",
    ]);
  });

  it("EX-ACT-004: ignores the version that was sent", () => {
    expect(saved("FIT_GYM_H", 10)).toBe("FIT_GYM_L");
    expect(saved("FIT_GYM_L", 60)).toBe("FIT_GYM_H");
  });

  it("asks when the versions are different actions", () => {
    for (const group of ["HOB_TENNIS", "HOB_GOLF"]) {
      const versions = versionsOf(group);
      expect(versions, group).toHaveLength(3);
      expect(versionStarts(versions), group).toBeNull();
      for (const v of versions) {
        expect(versionForAmount(v, versions, v.maxAmountPerLog).code).toBe(v.code);
        expect(nextVersion(v.code, versions)).toBeNull();
      }
    }
  });

  it("never asks for an activity whose versions add up", () => {
    const groups = [...new Set(CATALOG.filter((a) => a.versionsDifferBy === "AMOUNT").map((a) => a.activityGroup))];
    expect(groups.filter((g) => versionsByAmount(versionsOf(g)) === null)).toEqual([]);
  });

  it("asks if two versions ever share a default amount", () => {
    const [light, moderate, heavy] = versionsOf("FIT_GYM");
    expect(versionsByAmount([light, { ...moderate, defaultAmount: light.defaultAmount }, heavy])).toBeNull();
  });

  it("picks Home cooking and Healthy eating by the number of meals", () => {
    expect([1, 2, 3].map((meals) => saved("HLT_HOMECOOK_L", meals))).toEqual(["HLT_HOMECOOK_L", "HLT_HOMECOOK_M", "HLT_HOMECOOK_H"]);
    expect([1, 2, 3, 6].map((meals) => saved("HLT_MEAL_L", meals))).toEqual(["HLT_MEAL_L", "HLT_MEAL_M", "HLT_MEAL_H", "HLT_MEAL_H"]);
  });

  it("gives the log form the amount each version starts at", () => {
    expect([...versionStarts(versionsOf("FIT_GYM"))!]).toEqual([
      ["FIT_GYM_L", 0],
      ["FIT_GYM_M", 45],
      ["FIT_GYM_H", 60],
    ]);
  });

  it("never counts more for less load: 20, 29 and 30 push-ups are 2, 75 are 3", () => {
    expect([10, 20, 29, 30, 45, 74, 75, 150].map((reps) => load("FIT_PUSHUPS_L", reps))).toEqual([1, 2, 2, 2, 3, 3, 3, 6]);
    expect(load("FIT_GYM_L", 44)).toBeCloseTo(1.47);
    expect(load("FIT_GYM_L", 90)).toBe(4.5);
  });

  it("holds for every activity where the amount picks: a bigger amount never has less load", () => {
    const picking = [...new Set(CATALOG.map((a) => a.activityGroup))].filter((g) => versionsByAmount(versionsOf(g)));
    expect(picking.length).toBe(90);
    for (const group of picking) {
      const { code, maxAmountPerLog } = versionsOf(group)[0];
      // One limit for all three versions, so picking another never goes past it.
      expect(new Set(versionsOf(group).map((v) => v.maxAmountPerLog)).size, group).toBe(1);
      let before = 0;
      for (let quarter = 1; quarter <= maxAmountPerLog * 4; quarter++) {
        const now = load(code, quarter / 4);
        if (now < before) throw new Error(`${group}: ${quarter / 4} has a load of ${now}, less than ${before}`);
        before = now;
      }
    }
  });

  it("leaves the load of a log saved before this rule as it was", () => {
    // 50 minutes saved as Light, past the Moderate default: not limited.
    const light = activity("FIT_GYM_L");
    expect(logLoad({ ...light, amount: 50, next: nextVersion(light.code, versionsOf("FIT_GYM")) })).toBeCloseTo(50 / 30);
  });
});

let nextId = 0;
function log(activityGroup: string, intensity: "L" | "M" | "H" = "L", masteryShown = true, multiplier = 1) {
  const xp = { L: [2, 5], M: [3, 10], H: [5, 20] }[intensity];
  return { id: `log${++nextId}`, activityGroup, characterXp: xp[0], skillXp: xp[1], masteryShown, multiplier } satisfies DayLog & { masteryShown: boolean };
}

describe("dayLogRewards", () => {
  it("rewards only the first 2 logs of an activity, counting all its versions together", () => {
    const logs = [log("FIT_WALK", "L"), log("FIT_WALK", "M"), log("FIT_WALK", "H")];
    const rewards = dayLogRewards(logs);
    expect(rewards.get(logs[0].id)).toEqual({ rewarded: true, characterXpAwarded: 2, skillXpAwarded: 5 });
    expect(rewards.get(logs[1].id)).toEqual({ rewarded: true, characterXpAwarded: 3, skillXpAwarded: 10 });
    expect(rewards.get(logs[2].id)).toEqual({ rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 });
  });

  it("counts the limit separately for each activity", () => {
    const logs = [log("FIT_WALK"), log("FIT_WALK"), log("FIT_GYM")];
    expect(dayLogRewards(logs).get(logs[2].id)?.rewarded).toBe(true);
  });

  it("caps character XP from logs at 15 a day but still gives skill XP", () => {
    const logs = [log("A", "H"), log("B", "H"), log("C", "M"), log("D", "H"), log("E", "L")];
    const rewards = dayLogRewards(logs);
    expect(logs.map((l) => rewards.get(l.id)?.characterXpAwarded)).toEqual([5, 5, 3, 2, 0]);
    expect(rewards.get(logs[4].id)).toEqual({ rewarded: true, characterXpAwarded: 0, skillXpAwarded: 5 });
  });

  it("recalculates after a delete: a later log moves into the rewarded two", () => {
    const logs = [log("FIT_WALK"), log("FIT_WALK"), log("FIT_WALK")];
    expect(dayLogRewards(logs).get(logs[2].id)?.rewarded).toBe(false);
    const afterDelete = dayLogRewards([logs[0], logs[2]]);
    expect(afterDelete.get(logs[2].id)?.rewarded).toBe(true);
  });

  it("TC-LOG-001: changing a log's amount leaves its XP matching the new amount (XP is per log, not per minute)", () => {
    const thirty = log("FIT_GYM");
    const before = dayLogRewards([thirty]).get(thirty.id);
    const after = dayLogRewards([{ ...thirty }]).get(thirty.id); // amount isn't an input
    expect(after).toEqual(before);
  });
});

describe("diminishing returns on log XP", () => {
  const paid = (l: ReturnType<typeof log>) => ({ ...l, ...dayLogRewards([l]).get(l.id)! });

  it("multiplies character and mastery XP and rounds to whole numbers, halves up", () => {
    const awarded = ([1, 0.75, 0.5, 0.25, 0.1] as const).map((m) => {
      const { characterXpAwarded, skillXpAwarded } = paid(log("FIT_GYM", "H", true, m));
      return [characterXpAwarded, skillXpAwarded];
    });
    expect(awarded).toEqual([[5, 20], [4, 15], [3, 10], [1, 5], [1, 2]]);
    expect(paid(log("FIT_WALK", "L", true, 0.1))).toMatchObject({ rewarded: true, characterXpAwarded: 0, skillXpAwarded: 1 });
  });

  it("applies the 15 XP cap and the 2-log limit after the reduction", () => {
    const logs = ["A", "B", "C", "D", "E", "F"].map((group) => log(group, "H", true, 0.5)); // 3 each
    const rewards = dayLogRewards(logs);
    expect(logs.map((l) => rewards.get(l.id)!.characterXpAwarded)).toEqual([3, 3, 3, 3, 3, 0]);
    const walks = [log("W", "L", true, 0.1), log("W", "L", true, 0.1), log("W")];
    expect(dayLogRewards(walks).get(walks[2].id)!.rewarded).toBe(false); // Reduced logs still use up the two.
  });

  it("tells a reduced log from one past the daily cap", () => {
    expect(rewardLimits(paid(log("A", "L")), 2)).toEqual({ reduced: false, capReached: false });
    expect(rewardLimits(paid(log("A", "L", false, 0.1)), 5)).toEqual({ reduced: true, capReached: false });
    const capped = { ...log("A", "L", false), rewarded: true, characterXpAwarded: 0, skillXpAwarded: 0 };
    expect(rewardLimits(capped, 15)).toEqual({ reduced: false, capReached: true });
    // Rounding can still give a reduced log everything, and a log paid in full was never reduced.
    expect(rewardLimits(paid(log("A", "L", true, 0.95)), 2)).toEqual({ reduced: false, capReached: false });
    const full = { ...log("A", "H", true, 0.5), rewarded: true, characterXpAwarded: 5, skillXpAwarded: 20 };
    expect(rewardLimits(full, 5)).toEqual({ reduced: false, capReached: false });
    // Past the 2 rewarded logs, that's the reason given instead.
    const third = { ...log("A", "L", true, 0.1), rewarded: false, characterXpAwarded: 0, skillXpAwarded: 0 };
    expect(rewardLimits(third, 5)).toEqual({ reduced: false, capReached: false });
  });

  it("doesn't blame a full pool for a debuff, or miss one behind a buff", () => {
    const effects = (multiplier: number, effect: number) => ({
      ...log("A", "M", true, multiplier),
      characterEffect: effect,
      masteryEffect: effect,
    });
    expect(rewardLimits(paid(effects(1, 0.9)), 5)).toEqual({ reduced: false, capReached: false });
    expect(rewardLimits(paid(effects(1, 1.25)), 5)).toEqual({ reduced: false, capReached: false });
    expect(rewardLimits(paid(effects(0.9, 1.25)), 5)).toEqual({ reduced: true, capReached: false });
  });

  it("applies buffs after diminishing returns, rounds once, and keeps the daily limits", () => {
    const buffed = { ...log("A", "M", true, 0.5), masteryEffect: 1.1 };
    expect(paid(buffed)).toMatchObject({ skillXpAwarded: 6 }); // 5.5, not 5 plus 10%
    const heavy = { ...log("B", "H"), characterEffect: 1.25 };
    const before = { activityGroup: "C", rewarded: true, characterXpAwarded: 12, skillXpAwarded: 20 };
    expect(dayLogRewards([heavy], [before]).get(heavy.id)?.characterXpAwarded).toBe(3);
    expect(dayLogRewards([heavy], [{ ...before, activityGroup: "B" }, { ...before, activityGroup: "B" }]).get(heavy.id)).toEqual({
      rewarded: false,
      characterXpAwarded: 0,
      skillXpAwarded: 0,
    });
  });

  it("doesn't hint at hidden mastery: only its character XP gives a reason", () => {
    // At 75%, a Light log's 2 XP rounds back to 2, but its 5 mastery XP drops to 4.
    expect(rewardLimits(paid(log("A", "L", true, 0.75)), 2)).toEqual({ reduced: true, capReached: false });
    expect(rewardLimits(paid(log("A", "L", false, 0.75)), 2)).toEqual({ reduced: false, capReached: false });
  });

  it("still gives the reason a log was paid less after the day's numbers change", () => {
    // Paid in the 10% band; a changed training answer has since put it back at 100%.
    const slotted = { ...paid(log("A", "L", true, 0.1)), multiplier: 1 };
    const unslotted = { ...paid(log("A", "L", false, 0.1)), multiplier: 1 };
    expect(rewardLimits(slotted, 5)).toEqual({ reduced: true, capReached: false });
    expect(rewardLimits(unslotted, 5)).toEqual({ reduced: true, capReached: false });
    // Cut short by the cap, not by a full load pool.
    const cut = { ...log("A", "H", true), rewarded: true, characterXpAwarded: 2, skillXpAwarded: 20 };
    expect(rewardLimits(cut, 15)).toEqual({ reduced: false, capReached: false });
  });
});

describe("correctionBlock", () => {
  const today = "2026-12-01";
  const day = { gameDate: today, lateNightDate: null };
  const now = new Date("2026-12-01T17:00:00Z"); // noon in New York
  /** A log made at noon on its own day, unless it says otherwise. */
  const log = (gameDate: string, more: { loggedAt?: Date; missedDayEntry?: boolean; deletedAt?: Date } = {}) => ({
    gameDate,
    loggedAt: new Date(`${gameDate}T17:00:00Z`),
    missedDayEntry: false,
    deletedAt: null,
    ...more,
  });

  it("allows correcting any log from today", () => {
    expect(correctionBlock(log(today), day, now)).toBeNull();
  });

  it("keeps the day that just ended open during its late-night window, then closes it", () => {
    const late = { gameDate: today, lateNightDate: "2026-11-30" };
    expect(correctionBlock(log("2026-11-30"), late, now)).toBeNull();
    expect(correctionBlock(log("2026-11-29"), late, now)).toBe("CLOSED");
    expect(correctionBlock(log("2026-11-30"), day, now)).toBe("CLOSED");
  });

  it("TC-LOG-003: refuses a log from the previous game day", () => {
    expect(correctionBlock(log("2026-11-30"), day, now)).toBe("CLOSED");
  });

  it("TC-DAY-003, EX-BACKFILL-009: keeps a log added to an earlier day open for 2 hours after it was saved", () => {
    const loggedAt = now;
    const after = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
    for (const gameDate of ["2026-11-30", "2026-11-29", "2026-11-28"]) {
      expect(correctionBlock(log(gameDate, { loggedAt }), day, after(60))).toBeNull();
      expect(correctionBlock(log(gameDate, { loggedAt }), day, after(119))).toBeNull();
      expect(correctionBlock(log(gameDate, { loggedAt }), day, after(120))).toBe("CLOSED");
      expect(correctionBlock(log(gameDate, { loggedAt }), day, after(125))).toBe("CLOSED");
    }
    // Added at 11:30 PM, still open at 12:30 AM though the day has left the list.
    const nextDay = { gameDate: "2026-12-02", lateNightDate: today };
    const added = log("2026-11-28", { loggedAt: new Date("2026-12-02T04:30:00Z") });
    expect(correctionBlock(added, nextDay, new Date("2026-12-02T05:30:00Z"))).toBeNull();
  });

  it("never reopens a log from the old Missed Day Entry", () => {
    expect(correctionBlock(log("2026-11-29", { loggedAt: now, missedDayEntry: true }), day, now)).toBe("CLOSED");
  });

  it("refuses a deleted log", () => {
    expect(correctionBlock(log(today, { deletedAt: now }), day, now)).toBe("DELETED");
  });
});

describe("logging checks", () => {
  it("keeps a night's sleep out of the activity log, but not naps", () => {
    expect(isLoggableActivity("HLT_SLEEP")).toBe(false);
    expect(isLoggableActivity("HLT_NAP")).toBe(true);
    expect(isLoggableActivity("FIT_WALK")).toBe(true);
  });

  it("rejects amounts above the activity's maximum, zero and non-numbers", () => {
    expect(checkLogAmount(180, 180)).toEqual({ ok: true });
    expect(checkLogAmount(0.5, 3)).toEqual({ ok: true });
    expect(checkLogAmount(181, 180)).toEqual({ ok: false, reason: "ABOVE_MAX" });
    expect(checkLogAmount(0, 180)).toEqual({ ok: false, reason: "NOT_POSITIVE" });
    expect(checkLogAmount(-5, 180)).toEqual({ ok: false, reason: "NOT_POSITIVE" });
    expect(checkLogAmount(Number.NaN, 180)).toEqual({ ok: false, reason: "NOT_POSITIVE" });
  });
});
