import { describe, expect, it } from "vitest";
import { characterTotalXpForLevel } from "./levels";
import { canSeeJourneyAgain, isJourneyDue, journeyOrbs, levelsBrought, shareOfDay, type JourneyDays } from "./journey";

// Monday the 11th to Friday the 15th of January 2027.
const [MON, TUE, WED, THU, FRI] = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"];
const days = (d: Partial<JourneyDays>): JourneyDays => ({ lastLogged: MON, endedByPlayer: false, lastEnded: MON, shownOn: null, ...d });

describe("TC-JOURNEY-002: the journey of a day that ended by itself", () => {
  it("plays once the next morning, with the login", () => {
    expect(isJourneyDue(days({}), true)).toBe(true);
    expect(isJourneyDue(days({ shownOn: TUE }), true)).toBe(false);
    expect(isJourneyDue(days({}), false)).toBe(false);
    // Monday's own morning showed Sunday's.
    expect(isJourneyDue(days({ shownOn: MON }), true)).toBe(true);
  });

  it("doesn't play after End the day, or with nothing logged", () => {
    expect(isJourneyDue(days({ endedByPlayer: true }), true)).toBe(false);
    expect(isJourneyDue(days({ lastLogged: null }), true)).toBe(false);
  });

  it("still plays once after days away", () => {
    const thursday = days({ lastEnded: WED });
    expect(isJourneyDue(thursday, true)).toBe(true);
    expect(isJourneyDue({ ...thursday, lastEnded: THU, shownOn: THU }, true)).toBe(false);
  });
});

describe("seeing the day again", () => {
  it("TC-JOURNEY-002: works until the next day ends", () => {
    expect(canSeeJourneyAgain(days({}))).toBe(true);
    expect(canSeeJourneyAgain(days({ lastEnded: TUE }))).toBe(false);
    expect(canSeeJourneyAgain(days({ lastEnded: TUE, shownOn: TUE }))).toBe(false);
    expect(canSeeJourneyAgain(days({ lastLogged: null }))).toBe(false);
  });

  it("works all day when an older day played this morning", () => {
    expect(canSeeJourneyAgain(days({ lastEnded: WED }))).toBe(false);
    expect(canSeeJourneyAgain(days({ lastEnded: WED, shownOn: THU }))).toBe(true);
    expect(canSeeJourneyAgain(days({ lastEnded: THU, shownOn: THU }))).toBe(false);
    expect(canSeeJourneyAgain(days({ lastEnded: FRI, shownOn: THU }))).toBe(false);
  });
});

describe("TC-JOURNEY-001: when an activity was done", () => {
  const at = (iso: string) => shareOfDay(new Date(iso), MON, "America/New_York");

  it("is its share of the player's own day", () => {
    expect(at("2027-01-11T05:00:00Z")).toBe(0);
    expect(at("2027-01-11T17:00:00Z")).toBe(0.5);
    expect(at("2027-01-11T23:00:00Z")).toBe(0.75);
  });

  it("is the end of the path after midnight, and the start before the day began", () => {
    expect(at("2027-01-12T05:15:00Z")).toBe(1);
    expect(at("2027-01-12T07:59:00Z")).toBe(1);
    expect(at("2027-01-11T02:00:00Z")).toBe(0);
  });

  it("fits a day that's an hour shorter", () => {
    expect(shareOfDay(new Date("2027-03-14T16:00:00Z"), "2027-03-14", "America/New_York")).toBeCloseTo(11 / 23);
  });
});

describe("TC-JOURNEY-001: the level-up an activity brought", () => {
  const two = characterTotalXpForLevel(2);
  const three = characterTotalXpForLevel(3);

  it("goes to the log whose XP, quest or achievement reached it", () => {
    const entries = [
      { logId: "a", amount: two - 1 },
      { logId: "b", amount: 1 },
      { logId: "c", amount: 3 },
      { logId: "d", amount: 5 },
      { logId: "d", amount: three - two },
    ];
    expect([...levelsBrought(entries, 3)]).toEqual([["b", 2], ["d", 3]]);
  });

  it("is the highest when one log brought several", () => {
    expect([...levelsBrought([{ logId: "a", amount: two }, { logId: "a", amount: three - two }], 3)]).toEqual([["a", 3]]);
  });

  it("isn't there twice after XP was taken back and earned again", () => {
    const entries = [{ logId: "a", amount: two }, { logId: "a", amount: -20 }, { logId: "b", amount: 20 }];
    expect([...levelsBrought(entries, 2)]).toEqual([["a", 2]]);
  });

  it("belongs to no log when a streak brought it", () => {
    expect([...levelsBrought([{ logId: null, amount: two }, { logId: "a", amount: 5 }], 2)]).toEqual([]);
  });
});

describe("TC-JOURNEY-001: the orbs the day trained", () => {
  const credit = (attribute: string, gameDate: string, points = 1) => ({ attribute, gameDate, points });

  it("go from yesterday's step to today's", () => {
    const { orbs } = journeyOrbs([credit("STR", MON), credit("STR", TUE), credit("END", MON), credit("KNO", TUE, 0)], TUE);
    const of = (attribute: string) => orbs.find((o) => o.attribute === attribute);
    expect(of("STR")).toMatchObject({ trained: true, before: 2, step: 3 });
    expect(of("END")).toMatchObject({ trained: false, before: 2, step: 2 });
    expect(of("KNO")).toMatchObject({ trained: false, before: 1, step: 1 });
  });

  it("an orb the day didn't train has its new step already, when an old day left the 14", () => {
    const { orbs } = journeyOrbs([credit("FOC", "2026-12-29"), credit("FOC", "2027-01-05")], TUE);
    expect(orbs.find((o) => o.attribute === "FOC")).toMatchObject({ trained: false, before: 2, step: 2, days: 1 });
  });
});
