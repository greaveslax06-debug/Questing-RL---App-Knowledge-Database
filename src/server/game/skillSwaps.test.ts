import { describe, expect, it } from "vitest";
import { countedMastery, nextSwapOn, suggestSkills, suggestionsFrom, swapSkill, xpWhenItLeftNow, type FilledSlot } from "./skillSwaps";

const slots = (lastSwappedOn: string | null = null): FilledSlot[] => [
  { slotIndex: 0, skillId: "guitar", lastSwappedOn },
  { slotIndex: 1, skillId: "running", lastSwappedOn: null },
];

describe("swapping the skill in a slot", () => {
  it("TC-UNLOCK-001: a slot's first swap is open, because filling it isn't a swap", () => {
    expect(swapSkill({ slotIndex: 0, skillId: "piano", filled: slots(), today: "2027-01-01" })).toEqual({
      ok: true,
      oldSkillId: "guitar",
    });
  });

  it("TC-UNLOCK-001: the same slot refuses another swap for 14 days, and says when", () => {
    const swap = (today: string) => swapSkill({ slotIndex: 0, skillId: "piano", filled: slots("2027-01-01"), today });
    const refused = { ok: false, reason: "SWAPPED_RECENTLY", opensOn: "2027-01-15" };
    expect(swap("2027-01-01")).toEqual(refused);
    expect(swap("2027-01-14")).toEqual(refused);
    expect(swap("2027-01-15")).toEqual({ ok: true, oldSkillId: "guitar" });
  });

  it("TC-UNLOCK-001: another slot can still be swapped", () => {
    expect(swapSkill({ slotIndex: 1, skillId: "piano", filled: slots("2027-01-01"), today: "2027-01-02" })).toMatchObject({
      ok: true,
      oldSkillId: "running",
    });
  });

  it("refuses an empty slot and a skill that's already in a slot, its own included", () => {
    const swap = (slotIndex: number, skillId: string) =>
      swapSkill({ slotIndex, skillId, filled: slots(), today: "2027-01-01" });
    expect(swap(2, "piano")).toEqual({ ok: false, reason: "SLOT_EMPTY" });
    expect(swap(0, "running")).toEqual({ ok: false, reason: "ALREADY_SLOTTED" });
    expect(swap(0, "guitar")).toEqual({ ok: false, reason: "ALREADY_SLOTTED" });
  });

  it("EX-XP-022: swapping back and forth in one slot takes 14 days each time", () => {
    expect(nextSwapOn(null, "2027-01-01")).toBeNull();
    expect(nextSwapOn("2027-01-01", "2027-01-02")).toBe("2027-01-15");
    expect(nextSwapOn("2027-01-15", "2027-01-28")).toBe("2027-01-29");
    expect(nextSwapOn("2027-01-15", "2027-01-29")).toBeNull();
  });
});

describe("suggesting skills", () => {
  const at = (day: number) => new Date(Date.UTC(2027, 0, day));
  const none = new Set<string>();

  it("TC-UNLOCK-003: the most logged skill comes first, and never more than 3", () => {
    const logged = [
      { skillId: "chess", logs: 1, lastLoggedAt: at(9) },
      { skillId: "photography", logs: 3, lastLoggedAt: at(2) },
      { skillId: "running", logs: 9, lastLoggedAt: at(9) },
    ];
    expect(suggestSkills(logged, new Set(["running"]))).toEqual(["photography", "chess"]);
    const many = ["a", "b", "c", "d"].map((skillId, i) => ({ skillId, logs: 9 - i, lastLoggedAt: at(1) }));
    expect(suggestSkills(many, none)).toEqual(["a", "b", "c"]);
  });

  it("TC-UNLOCK-003: logs from over 90 days ago don't count", () => {
    // 90 days before March 31 is December 31.
    expect(suggestionsFrom("2027-03-31")).toBe("2026-12-31");
  });

  it("adds up a skill's activities, and puts the skill logged last first on a tie", () => {
    const logged = [
      { skillId: "chess", logs: 2, lastLoggedAt: at(3) },
      { skillId: "piano", logs: 1, lastLoggedAt: at(1) },
      { skillId: "piano", logs: 1, lastLoggedAt: at(5) },
      { skillId: "cooking", logs: 1, lastLoggedAt: at(9) },
    ];
    expect(suggestSkills(logged, none)).toEqual(["piano", "chess", "cooking"]);
  });
});

describe("the mastery a swapped-out skill counts with", () => {
  // Mastery 2 costs 15 mastery XP and Mastery 3 costs 17 more (docs/XP_TABLES.md).
  it("counts everything while the skill is in a slot", () => {
    expect(countedMastery({ totalXp: 32, started: true, xpWhenItLeft: null })).toBe(3);
    expect(countedMastery({ totalXp: 0, started: false, xpWhenItLeft: null })).toBe(0);
  });

  it("counts what it had when it left, not what it has earned out of sight since", () => {
    expect(countedMastery({ totalXp: 200, started: true, xpWhenItLeft: 15 })).toBe(2);
  });

  it("counts as not started if it left before its first log", () => {
    expect(countedMastery({ totalXp: 40, started: true, xpWhenItLeft: 0 })).toBe(0);
  });

  it("goes down with a deleted log, and hidden XP doesn't bring it back", () => {
    expect(xpWhenItLeftNow(null, 40)).toBeNull();
    expect(xpWhenItLeftNow(40, 60)).toBe(40);
    const lowered = xpWhenItLeftNow(40, 30);
    expect(lowered).toBe(30);
    expect(xpWhenItLeftNow(lowered, 50)).toBe(30);
  });
});
