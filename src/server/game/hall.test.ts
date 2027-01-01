import { describe, expect, it } from "vitest";
import { ORB_ATTRIBUTES } from "@/lib/guildHall";
import { ACHIEVEMENTS, BUILT_ATTRIBUTES } from "./config";
import { shiftGameDate } from "./gameDay";
import { earnedToday, hallOrbs, orbStep, trophyOf } from "./hall";

const TODAY = "2027-01-14";
/** An attribute trained once on each of these days, counted back from today. */
const trained = (attribute: string, daysAgo: readonly number[], points = 1) =>
  daysAgo.map((ago) => ({ attribute, gameDate: shiftGameDate(TODAY, -ago), points }));
const strength = (credits: ReturnType<typeof trained>) => hallOrbs(credits, TODAY).orbs[0];

describe("TC-HALL-001: each achievement's trophy", () => {
  it("is the one for its kind, as the art pack lists them", () => {
    const of = (trophy: string) => ACHIEVEMENTS.filter((a) => trophyOf(a) === trophy).map((a) => a.title);
    expect(of("level")).toEqual(["Adventurer", "Seasoned Hero", "Living Legend"]);
    expect(of("streak")).toEqual(["Showing Up", "Building Momentum", "Relentless", "Iron Will", "Unbreakable", "Comeback Story"]);
    expect(of("quest")).toEqual(["Challenge Accepted", "Bounty Hunter", "Veteran Adventurer", "World Walker"]);
    expect(of("two-roads")).toEqual(["Two Roads"]);
    for (const category of ["fitness", "health", "career", "education", "hobbies"]) expect(of(category)).toHaveLength(4);
    expect(of("education")).toEqual(["Student", "Scholar", "Sage", "Archmage"]);
  });

  it("the newest is new today only when it was earned on the day the hall is shown for", () => {
    const timeZone = "America/New_York";
    const evening = { through: TODAY, now: new Date("2027-01-15T02:00:00Z"), timeZone };
    expect(earnedToday(new Date("2027-01-14T05:00:00Z"), evening)).toBe(true);
    expect(earnedToday(new Date("2027-01-14T04:59:00Z"), evening)).toBe(false);
    // Ending the 14th at 1:00 AM, with an achievement from a log made at 12:30 AM.
    const late = { through: TODAY, now: new Date("2027-01-15T06:00:00Z"), timeZone };
    expect(earnedToday(new Date("2027-01-15T05:30:00Z"), late)).toBe(true);
    expect(earnedToday(new Date("2027-01-14T04:59:00Z"), late)).toBe(false);
    // After a move west, the player stays on the 14th while the calendar still says the 13th.
    const west = { through: TODAY, now: new Date("2027-01-14T07:00:00Z"), timeZone: "America/Los_Angeles" };
    expect(earnedToday(new Date("2027-01-14T06:30:00Z"), west)).toBe(true);
  });
});

describe("TC-HALL-002: the orbs", () => {
  it("take a step for each day trained up to 4, then at 5 and at 7", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 14].map(orbStep)).toEqual([1, 2, 3, 4, 5, 6, 6, 7, 7, 7]);
  });

  it("count the last 14 days, today included, and nothing before or after them", () => {
    expect(strength(trained("STR", [0, 13]))).toEqual({ attribute: "STR", days: 2, step: 3 });
    expect(strength(trained("STR", [14, 15]))).toEqual({ attribute: "STR", days: 0, step: 1 });
    // Ending yesterday after midnight leaves out what was logged for the new day.
    expect(strength(trained("STR", [-1]))).toEqual({ attribute: "STR", days: 0, step: 1 });
  });

  it("count a day once, and only when it earned points", () => {
    expect(strength([...trained("STR", [2]), ...trained("STR", [2])]).days).toBe(1);
    expect(strength(trained("STR", [1, 2], 0)).days).toBe(0);
    expect(strength(trained("STR", [1], 0.05)).days).toBe(1);
  });

  it("there are six, without one for Vitality, in the order of the pictures", () => {
    const { orbs } = hallOrbs(trained("VIT", [0]), TODAY);
    expect(orbs.map((o) => o.attribute)).toEqual([...ORB_ATTRIBUTES]);
    expect(ORB_ATTRIBUTES).toEqual(BUILT_ATTRIBUTES);
    expect(orbs.every((o) => o.days === 0)).toBe(true);
  });

  it("the hearth burns white-gold only once all six were trained on 3 days", () => {
    const five = BUILT_ATTRIBUTES.slice(0, 5).flatMap((a) => trained(a, [0, 4, 9]));
    expect(hallOrbs(five, TODAY).balanced).toBe(false);
    expect(hallOrbs([...five, ...trained("CHA", [1, 2])], TODAY).balanced).toBe(false);
    expect(hallOrbs([...five, ...trained("CHA", [1, 2, 3])], TODAY).balanced).toBe(true);
  });
});
