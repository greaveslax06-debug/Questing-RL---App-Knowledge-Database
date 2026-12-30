import { describe, expect, it } from "vitest";
import { logForDayHref, readLogDay, readTurnIn, turnInHref } from "./turnIn";
import type { ActivityOption } from "./types";

function activity(code: string, extra: Partial<ActivityOption> = {}): ActivityOption {
  return {
    code,
    activityGroup: code.replace(/_[LMH]$/, ""),
    name: code,
    aliases: [],
    intensity: "LIGHT",
    category: "FITNESS",
    specialization: "",
    skillId: "s1",
    skillName: "Walking",
    unit: "MINUTES",
    defaultAmount: 10,
    maxAmountPerLog: 240,
    startsAt: null,
    safetyNote: null,
    loggable: true,
    ...extra,
  } as ActivityOption;
}

const catalog = [activity("FIT_WALK_L"), activity("HLT_SLEEP_L", { loggable: false, unit: "HOURS" })];

function read(query: string) {
  return readTurnIn(new URLSearchParams(query), catalog);
}

describe("Turn in link", () => {
  it("builds the log screen link with the activity and amount", () => {
    expect(turnInHref("FIT_WALK_L", 10)).toBe("/log?activity=FIT_WALK_L&amount=10");
    expect(turnInHref("FIT_WALK_L", 0.25)).toBe("/log?activity=FIT_WALK_L&amount=0.25");
  });

  it("reads back the activity and amount it built", () => {
    const result = read(turnInHref("FIT_WALK_L", 7.5).split("?")[1]);
    expect(result?.activity.code).toBe("FIT_WALK_L");
    expect(result?.amount).toBe(7.5);
  });

  it("opens the log screen as usual with no Turn in", () => {
    expect(read("")).toBeNull();
    expect(read("activity=FIT_WALK_L")).toBeNull();
    expect(read("amount=10")).toBeNull();
  });

  it("ignores an unknown activity or one that isn't logged here", () => {
    expect(read("activity=NOT_REAL&amount=10")).toBeNull();
    expect(read("activity=fit_walk_l&amount=10")).toBeNull();
    expect(read("activity=HLT_SLEEP_L&amount=8")).toBeNull();
  });

  it("ignores a bad amount", () => {
    for (const amount of ["", "abc", "0", "-5", "NaN", "Infinity", "241", "1e9"]) {
      expect(read(`activity=FIT_WALK_L&amount=${encodeURIComponent(amount)}`), amount).toBeNull();
    }
  });

  it("accepts an amount right at the activity's limit for one log", () => {
    expect(read("activity=FIT_WALK_L&amount=240")?.amount).toBe(240);
  });
});

describe("a link that picks an earlier day", () => {
  const days = [{ id: "a".repeat(32) }, { id: "b".repeat(32) }];
  const read = (href: string) => readLogDay(new URL(href, "https://example.com").searchParams, days);

  it("TC-DAY-004: carries the id the server gave the day, with or without an activity", () => {
    expect(read(logForDayHref(days[1].id))).toBe(days[1]);
    expect(read(turnInHref("FIT_WALK_L", 10, days[0].id))).toBe(days[0]);
  });

  it("is ignored for no day, or one that isn't listed any more", () => {
    expect(read(turnInHref("FIT_WALK_L", 10))).toBeNull();
    expect(read(logForDayHref("c".repeat(32)))).toBeNull();
    expect(read("/log?day=2026-12-07")).toBeNull();
  });
});
