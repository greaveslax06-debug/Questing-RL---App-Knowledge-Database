import { describe, expect, it } from "vitest";
import { dayStateAt, type DayClock } from "./gameDay";
import { newDayChoiceQuests, resolveNewDayChoices } from "./newDay";

const NY: DayClock = { timeZone: "America/New_York", floorDate: null };

// Wednesday, December 2, 2026, 9:00 AM in New York.
const day = dayStateAt(new Date("2026-12-02T14:00:00Z"), NY);

const yesterdayQuest = { id: "q-old", slotIndex: 1, pickedOn: "2026-12-01" };
const olderQuest = { id: "q-older", slotIndex: 0, pickedOn: "2026-11-28" };
const todayQuest = { id: "q-new", slotIndex: 2, pickedOn: "2026-12-02" };

describe("newDayChoiceQuests", () => {
  it("TC-QUEST-008: offers keep or swap for quests left unfinished from an earlier game day", () => {
    const quests = newDayChoiceQuests({
      day,
      lastChoiceGameDate: "2026-12-01",
      activeQuests: [yesterdayQuest, todayQuest, olderQuest],
    });
    expect(quests.map((q) => q.id)).toEqual(["q-older", "q-old"]);
  });

  it("waits for the late-night window to close at 3:00 AM", () => {
    const params = { lastChoiceGameDate: "2026-12-01", activeQuests: [yesterdayQuest] };
    const at = (iso: string) => dayStateAt(new Date(iso), NY);
    expect(newDayChoiceQuests({ ...params, day: at("2026-12-02T05:30:00Z") })).toEqual([]); // 12:30 AM
    expect(newDayChoiceQuests({ ...params, day: at("2026-12-02T07:59:00Z") })).toEqual([]); // 2:59 AM
    expect(newDayChoiceQuests({ ...params, day: at("2026-12-02T08:00:00Z") })).toEqual([yesterdayQuest]); // 3:00 AM
  });

  it("is made once per game day", () => {
    expect(newDayChoiceQuests({ day, lastChoiceGameDate: "2026-12-02", activeQuests: [yesterdayQuest] })).toEqual([]);
  });

  it("waits for the first visit even after days away", () => {
    expect(newDayChoiceQuests({ day, lastChoiceGameDate: "2026-11-20", activeQuests: [yesterdayQuest] })).toEqual([
      yesterdayQuest,
    ]);
  });

  it("has nothing to ask on a new character's first day or when every quest is new today", () => {
    const params = { day, activeQuests: [todayQuest] };
    expect(newDayChoiceQuests({ ...params, lastChoiceGameDate: null })).toEqual([]);
    expect(newDayChoiceQuests({ ...params, lastChoiceGameDate: "2026-11-30" })).toEqual([]);
  });
});

describe("resolveNewDayChoices", () => {
  const quests = [olderQuest, yesterdayQuest];

  it("TC-QUEST-008: splits the quests into kept and swapped", () => {
    const result = resolveNewDayChoices(quests, [
      { questId: "q-old", choice: "SWAP" },
      { questId: "q-older", choice: "KEEP" },
    ]);
    expect(result).toEqual({ ok: true, keep: [olderQuest], swap: [yesterdayQuest] });
  });

  it("keeps any quest the player didn't answer for", () => {
    expect(resolveNewDayChoices(quests, [])).toEqual({ ok: true, keep: quests, swap: [] });
  });

  it("refuses a quest that isn't part of today's choice, or the same quest twice", () => {
    expect(resolveNewDayChoices(quests, [{ questId: "q-new", choice: "SWAP" }])).toEqual({
      ok: false,
      reason: "UNKNOWN_QUEST",
    });
    expect(
      resolveNewDayChoices(quests, [
        { questId: "q-old", choice: "SWAP" },
        { questId: "q-old", choice: "KEEP" },
      ]),
    ).toEqual({ ok: false, reason: "DUPLICATE_QUEST" });
  });
});
