import { describe, expect, it } from "vitest";
import { withCurrentStreaks } from "./streaks";
import type { GameEvent, StreakView } from "./types";

const main = { name: null, unit: "day" } as const;
const wellRested = { name: "Well Rested!", unit: "night" } as const;
const view = (over: Partial<StreakView>): StreakView => ({
  ...main,
  count: 5,
  best: 5,
  graceHeld: 0,
  graceProgress: 0,
  graceNeeded: 3,
  todayMarked: false,
  week: null,
  message: "5 days running.",
  ...over,
});

describe("withCurrentStreaks", () => {
  const used: GameEvent = { type: "STREAK_GRACE_USED", streak: main, used: 1, graceHeld: 1, count: 4, message: "4 days running." };

  it("TC-FINISH-002: news that waited for yesterday's question shows the streak as it is now", () => {
    expect(withCurrentStreaks([used], [view({})])).toEqual([{ ...used, count: 5, graceHeld: 0, message: "5 days running." }]);
  });

  it("matches each streak by name, and leaves the rest of the news alone", () => {
    const named: GameEvent = { ...used, streak: wellRested, count: 2, message: "2 nights." };
    const broken: GameEvent = { type: "STREAK_BROKEN", streak: main, endedAt: 4, message: "It rests." };
    expect(withCurrentStreaks([named, broken], [view({})])).toEqual([named, broken]);
  });

  it("keeps the news as sent when no streak is running any more", () => {
    expect(withCurrentStreaks([used], [view({ count: 0, message: null })])).toEqual([used]);
  });
});
