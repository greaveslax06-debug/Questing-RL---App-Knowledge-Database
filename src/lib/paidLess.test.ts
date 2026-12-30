import { describe, expect, it } from "vitest";
import { paidLessLines } from "./paidLess";

const log = (over: Partial<Parameters<typeof paidLessLines>[0][number]> = {}) => ({
  activityName: "Guitar",
  rewarded: true,
  capReached: false,
  reducedPool: null,
  ...over,
});
const today = { isToday: true };

describe("TC-LOG-008: why the day's logs paid less, beside its XP", () => {
  it("says nothing when every log paid in full", () => {
    expect(paidLessLines([log(), log()], today)).toEqual([]);
  });

  it("names each activity past its 2 rewarded logs once", () => {
    const past = log({ rewarded: false });
    expect(paidLessLines([log(), log(), past, past], today)).toEqual([
      {
        line: "Guitar: quests only from here",
        why: "You've already earned XP twice today from Guitar, so anything past that goes toward quests.",
      },
    ]);
    const golf = log({ rewarded: false, activityName: "Golf - Driving range" });
    expect(paidLessLines([past, golf], { isToday: false })).toEqual([
      {
        line: "Guitar and Golf: quests only from here",
        why: "You've already earned XP twice that day from Guitar and Golf, so anything past that goes toward quests.",
      },
    ]);
  });

  it("says when the day's character XP ran out, and when a load pool was full, each once", () => {
    const lines = paidLessLines([log({ capReached: true, reducedPool: "PHYSICAL" }), log({ reducedPool: "PHYSICAL" })], today);
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      line: "Activity XP is full for today",
      why: "You've earned today's character XP from activities. Quests can still give more.",
    });
    expect(lines[1].line).toBe("Less XP: your body needs rest");
    expect(lines[1].why).toMatch(/^Your body .* some of these logs gave less XP/);
  });

  it("names the day, not today, for an earlier day's logs", () => {
    const past = log({ rewarded: false, capReached: true });
    expect(paidLessLines([past], { isToday: false }).map((l) => l.line)).toEqual([
      "Guitar: quests only from here",
      "Activity XP is full for that day",
    ]);
  });
});
