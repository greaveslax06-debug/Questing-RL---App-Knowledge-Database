import { describe, expect, it } from "vitest";
import { gameDayAt, type DaySchedule } from "./gameDay";
import { newDayChoiceQuests, resolveNewDayChoices, sameDaySettings } from "./newDay";

const SCHEDULE: DaySchedule = {
  current: { timeZone: "America/New_York", bedtime: "23:00", wakeTime: "07:00" },
  pending: null,
};

// Wednesday Dec 2, 2026, 9:00 AM in New York. The game day started at 3:00 AM local.
const NOW = new Date("2026-12-02T14:00:00Z");
const TODAY = gameDayAt(NOW, SCHEDULE);

const yesterdayQuest = { id: "q-old", slotIndex: 1, pickedAt: new Date("2026-12-01T20:00:00Z") };
const lateNightQuest = { id: "q-late", slotIndex: 0, pickedAt: new Date("2026-12-02T07:30:00Z") }; // 2:30 AM local
const todayQuest = { id: "q-new", slotIndex: 2, pickedAt: new Date("2026-12-02T13:00:00Z") };

describe("newDayChoiceQuests", () => {
  it("TC-QUEST-008: offers keep or swap for quests left unfinished from an earlier game day", () => {
    expect(TODAY.gameDate).toBe("2026-12-02");
    const quests = newDayChoiceQuests({
      gameDate: TODAY.gameDate,
      dayStartsAt: TODAY.startsAt,
      lastChoiceGameDate: "2026-12-01",
      activeQuests: [yesterdayQuest, todayQuest, lateNightQuest],
    });
    // A quest picked at 2:30 AM belongs to the day before (the day changes at 3:00 AM).
    expect(quests.map((q) => q.id)).toEqual(["q-late", "q-old"]);
  });

  it("is made once per game day", () => {
    expect(
      newDayChoiceQuests({
        gameDate: TODAY.gameDate,
        dayStartsAt: TODAY.startsAt,
        lastChoiceGameDate: "2026-12-02",
        activeQuests: [yesterdayQuest],
      }),
    ).toEqual([]);
  });

  it("waits for the first visit even after days away", () => {
    expect(
      newDayChoiceQuests({
        gameDate: TODAY.gameDate,
        dayStartsAt: TODAY.startsAt,
        lastChoiceGameDate: "2026-11-20",
        activeQuests: [yesterdayQuest],
      }).map((q) => q.id),
    ).toEqual(["q-old"]);
  });

  it("has nothing to ask on a new character's first day or when every quest is new today", () => {
    const params = { gameDate: TODAY.gameDate, dayStartsAt: TODAY.startsAt, activeQuests: [todayQuest] };
    expect(newDayChoiceQuests({ ...params, lastChoiceGameDate: null })).toEqual([]);
    expect(newDayChoiceQuests({ ...params, lastChoiceGameDate: "2026-11-30" })).toEqual([]);
  });
});

describe("resolveNewDayChoices", () => {
  const quests = [lateNightQuest, yesterdayQuest];

  it("TC-QUEST-008: splits the quests into kept and swapped", () => {
    const result = resolveNewDayChoices(quests, [
      { questId: "q-old", choice: "SWAP" },
      { questId: "q-late", choice: "KEEP" },
    ]);
    expect(result).toEqual({ ok: true, keep: [lateNightQuest], swap: [yesterdayQuest] });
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

describe("sameDaySettings", () => {
  it("compares time zone and sleep schedule", () => {
    expect(sameDaySettings(SCHEDULE.current, { ...SCHEDULE.current })).toBe(true);
    expect(sameDaySettings(SCHEDULE.current, { ...SCHEDULE.current, wakeTime: "07:30" })).toBe(false);
    expect(sameDaySettings(SCHEDULE.current, { ...SCHEDULE.current, timeZone: "Europe/London" })).toBe(false);
  });
});
