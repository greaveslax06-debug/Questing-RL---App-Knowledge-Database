import { describe, expect, it } from "vitest";
import { paidLessLines } from "./paidLess";

const log = (over: Partial<Parameters<typeof paidLessLines>[0][number]> = {}) => ({
  activityName: "Guitar",
  rewarded: true,
  capReached: false,
  reducedPool: null,
  ...over,
});
const today = { isToday: true, forQuests: true };

describe("TC-LOG-008: why the day's logs paid less, beside its XP", () => {
  it("says nothing when every log paid in full", () => {
    expect(paidLessLines([log(), log()], today)).toEqual([]);
  });

  it("names each activity past its 2 rewarded logs once", () => {
    const past = log({ rewarded: false });
    expect(paidLessLines([log(), log(), past, past], today)).toEqual([
      "You've already earned XP twice today from Guitar. Anything past that goes toward quests only.",
    ]);
    const golf = log({ rewarded: false, activityName: "Golf - Driving range" });
    expect(paidLessLines([past, golf], { isToday: false, forQuests: false })).toEqual([
      "You've already earned XP twice that day from Guitar and Golf.",
    ]);
  });

  it("says when the day's character XP ran out, and when a load pool was full, each once", () => {
    const lines = paidLessLines([log({ capReached: true, reducedPool: "PHYSICAL" }), log({ reducedPool: "PHYSICAL" })], today);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("today's character XP");
    expect(lines[1]).toMatch(/^Your body .* some of these logs gave less XP/);
  });
});
