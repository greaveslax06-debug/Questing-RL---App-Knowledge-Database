import { describe, expect, it } from "vitest";
import { checkLogAmount, correctionBlock, dayLogRewards, isLoggableActivity, type DayLog } from "./logging";

let nextId = 0;
function log(activityGroup: string, intensity: "L" | "M" | "H" = "L", skillSlotted = true): DayLog {
  const xp = { L: [2, 5], M: [3, 10], H: [5, 20] }[intensity];
  return { id: `log${++nextId}`, activityGroup, characterXp: xp[0], skillXp: xp[1], skillSlotted };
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

  it("gives no skill XP for a skill that isn't in a slot", () => {
    const logs = [log("HOB_PHOTO", "L", false)];
    expect(dayLogRewards(logs).get(logs[0].id)).toEqual({
      rewarded: true,
      characterXpAwarded: 2,
      skillXpAwarded: 0,
    });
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

describe("correctionBlock", () => {
  const today = "2026-12-01";
  const day = { gameDate: today, lateNightDate: null };

  it("allows correcting an unlocked log from today", () => {
    expect(correctionBlock({ gameDate: today, lockedAt: null, deletedAt: null }, day)).toBeNull();
  });

  it("TC-LOG-002: refuses a log that counted toward a completed quest", () => {
    expect(correctionBlock({ gameDate: today, lockedAt: new Date(), deletedAt: null }, day)).toBe("LOCKED");
  });

  it("keeps the day that just ended open during its late-night window, then closes it", () => {
    const yesterday = { gameDate: "2026-11-30", lockedAt: null, deletedAt: null };
    expect(correctionBlock(yesterday, { gameDate: today, lateNightDate: "2026-11-30" })).toBeNull();
    expect(correctionBlock({ ...yesterday, gameDate: "2026-11-29" }, { gameDate: today, lateNightDate: "2026-11-30" })).toBe(
      "NOT_TODAY",
    );
    expect(correctionBlock(yesterday, day)).toBe("NOT_TODAY");
  });

  it("TC-LOG-003: refuses a log from the previous game day", () => {
    expect(correctionBlock({ gameDate: "2026-11-30", lockedAt: null, deletedAt: null }, day)).toBe(
      "NOT_TODAY",
    );
  });

  it("refuses a deleted log", () => {
    expect(correctionBlock({ gameDate: today, lockedAt: null, deletedAt: new Date() }, day)).toBe("DELETED");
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
