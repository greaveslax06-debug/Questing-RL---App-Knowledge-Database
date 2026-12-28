import { describe, expect, it } from "vitest";
import { shiftGameDate, type GameDate } from "./gameDay";
import { followUpkeep, gainsAsLogged, masteryUpkeep, type Earned, type FadeRules } from "./upkeep";

const START = "2027-01-01"; // Level 13
const on = (days: number): GameDate => shiftGameDate(START, days);
const skill: FadeRules = {
  startsOn: START,
  passedOver: [],
  stays: [{ from: "2026-06-01", to: null }],
  lossPercent: 2,
  whole: true,
  settledThrough: null,
};
const attribute: FadeRules = { ...skill, stays: null, whole: false };
const log = (day: number, amount: number, id = `${day}`): Earned => ({ id, gameDate: on(day), amount, practiced: true });
const mastery = (entries: Earned[], today: number, rules: Partial<FadeRules> = {}, base = 1000) =>
  masteryUpkeep({
    earnedTotal: base + entries.reduce((sum, e) => sum + e.amount, 0),
    entries,
    rules: { ...skill, ...rules },
    today: on(today),
  });

describe("losing", () => {
  it("TC-FADE-001: 2% once 14 full days have passed, then again every 7", () => {
    const total = (today: number) => mastery([], today).total;
    expect([14, 15, 21, 22, 29].map(total)).toEqual([1000, 980, 980, 960, 941]);
  });

  it("TC-FADE-001: warns 3 days before the first loss, and not before the ones after it", () => {
    const warning = (today: number) => mastery([], today).fadesOn;
    expect([11, 12, 14, 15, 19].map(warning)).toEqual([null, on(15), on(15), null, null]);
  });

  it("TC-FADE-002: never drops below 75% of its best", () => {
    expect(mastery([], 183)).toMatchObject({ total: 750, best: 1000 });
    expect(mastery([], 183, {}, 999).total).toBe(750);
  });

  it("TC-FADE-003: the days start at Level 13, however long ago the last log was", () => {
    expect(mastery([], 0).total).toBe(1000);
    expect(mastery([], 14).total).toBe(1000);
  });

  it("nothing fades below Level 13", () => {
    expect(mastery([], 400, { startsOn: null })).toMatchObject({ total: 1000, best: 1000, fadesOn: null, recovering: false });
  });

  it("any practice starts the days again, even one that earned nothing", () => {
    expect(mastery([log(10, 0)], 24).total).toBe(1000);
    expect(mastery([log(10, 0)], 25).total).toBe(980);
    // A Rough night isn't practice.
    expect(mastery([{ ...log(10, 0), practiced: false }], 15).total).toBe(980);
  });

  it("starts the days when a skill is put in its slot, and stops them when it leaves", () => {
    expect(mastery([], 24, { stays: [{ from: on(10), to: null }] }).total).toBe(1000);
    expect(mastery([], 25, { stays: [{ from: on(10), to: null }] }).total).toBe(980);
    expect(mastery([], 100, { stays: [{ from: on(-30), to: on(5) }] })).toMatchObject({ total: 1000, fadesOn: null });
    const cameBack = [{ from: on(-30), to: on(16) }, { from: on(60), to: null }];
    expect(mastery([], 74, { stays: cameBack }).total).toBe(980);
    expect(mastery([], 75, { stays: cameBack }).total).toBe(960);
  });

  it("leaves out dates a time zone change skipped", () => {
    expect(mastery([], 15, { passedOver: [on(3)] }).total).toBe(1000);
    expect(mastery([], 16, { passedOver: [on(3)] }).total).toBe(980);
  });

  it("waits until the 14th day is settled", () => {
    expect(mastery([], 15, { settledThrough: on(13) })).toMatchObject({ total: 1000, fadesOn: on(15) });
    expect(mastery([], 15, { settledThrough: on(14) }).total).toBe(980);
  });

  it("doesn't warn about a loss too small to count", () => {
    expect(mastery([], 14, {}, 20).fadesOn).toBeNull();
    expect(mastery([], 100, {}, 20).total).toBe(20);
  });
});

describe("coming back", () => {
  it("TC-FADE-002: counts double up to its best, then the usual amount", () => {
    const back = mastery([log(16, 6), log(16, 6, "b"), log(17, 6)], 17); // 20 to win back
    expect([...back.gains.values()].map((g) => g.added)).toEqual([12, 10, 6]);
    expect(back).toMatchObject({ total: 1008, best: 1008, recovering: false });
    expect(mastery([log(16, 6)], 16)).toMatchObject({ total: 992, best: 1000, recovering: true });
  });

  it("EX-XP-023: letting it fade gains nothing over keeping it up", () => {
    const amounts = [16, 17, 18, 19, 20].map((day) => log(day, 9));
    const rested = mastery(amounts, 20);
    const kept = mastery([log(7, 0, "kept"), ...amounts], 20);
    expect(rested.total).toBeLessThan(kept.total);
    expect(kept.total).toBe(1045);
  });

  it("TC-FADE-003: a log for an earlier day works the fading out again", () => {
    expect(mastery([], 20).total).toBe(980);
    expect(mastery([log(12, 5)], 20)).toMatchObject({ total: 1005, best: 1005 });
  });

  it("fades again after coming back", () => {
    expect(mastery([log(16, 10)], 31)).toMatchObject({ total: 980, best: 1000, recovering: false });
  });

  it("counts only what a skill had earned when it left its slot", () => {
    const entries = [log(3, 10), log(8, 40)];
    const all = { earnedTotal: 150, entries, rules: skill, today: on(9) };
    expect(masteryUpkeep(all).total).toBe(150);
    expect(masteryUpkeep({ ...all, upTo: 110 }).total).toBe(110);
    expect(masteryUpkeep({ ...all, upTo: 60 }).total).toBe(60);
  });
});

describe("attributes", () => {
  it("fade by fractions, and Knowledge by 1%", () => {
    const points = (lossPercent: number) => followUpkeep(50, { ...attribute, lossPercent }).on(on(22)).total;
    expect(points(2)).toBeCloseTo(48.02);
    expect(points(1)).toBeCloseTo(49.005);
  });

  it("are back at their best exactly", () => {
    const strength = followUpkeep(50, attribute);
    strength.earn(on(16), 0.5, true);
    expect(strength.on(on(16))).toEqual({ total: 50, best: 50, fadesOn: null, recovering: false });
  });
});

describe("what each log came to", () => {
  it("gives where the skill stood before it and after it, even before fading begins", () => {
    const entries = [
      { id: "a", gameDate: on(3), amount: 10, practiced: true },
      { id: "b", gameDate: on(3), amount: 5, practiced: true },
    ];
    const { gains } = masteryUpkeep({ earnedTotal: 40, entries, rules: { ...skill, startsOn: null }, today: on(4) });
    expect(gains.get("a")).toEqual({ before: { total: 25, best: 25 }, added: 10, total: 35 });
    expect(gains.get("b")).toEqual({ before: { total: 35, best: 35 }, added: 5, total: 40 });
  });

  it("goes by when it was logged: a day filled in later comes after what the player already had", () => {
    const at = (minute: number) => new Date(Date.UTC(2026, 11, 28, 12, minute));
    const entries = [
      { id: "filled", gameDate: on(1), amount: 10, practiced: true, at: at(5) },
      { id: "today", gameDate: on(3), amount: 13, practiced: true, at: at(0) },
    ];
    const { gains } = masteryUpkeep({ earnedTotal: 23, entries, rules: { ...skill, startsOn: null }, today: on(3) });
    expect(gains.get("today")).toMatchObject({ before: { total: 10 }, total: 23 });
    const logged = gainsAsLogged(entries, gains);
    expect(logged.get("today")).toEqual({ before: { total: 0, best: 0 }, added: 13, total: 13 });
    expect(logged.get("filled")).toEqual({ before: { total: 13, best: 13 }, added: 10, total: 23 });
  });
});
