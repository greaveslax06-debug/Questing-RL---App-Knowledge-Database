import { describe, expect, it } from "vitest";
import {
  NO_POINTS,
  ageMultiplier,
  attributeLevelUps,
  attributePointsForLevel,
  attributeProgress,
  attributeUpkeep,
  creditDays,
  dayCredit,
  dayLoads,
  fillMultiplier,
  fullPools,
  creditsEndingAt,
  logCredits,
  logLoad,
  logMultipliers,
  optimalLoad,
  poolFill,
  poolOf,
  poolOptimalLoads,
  questMultiplier,
  sessionsToNextLevel,
  trainingOn,
  type AttributeLevels,
  type AttributePoints,
  type AttributeUpkeep,
  type LoadLog,
  type TrainingProfile,
} from "./attributes";
import { BUILT_ATTRIBUTES, LOAD_POOLS, type Attribute } from "./config";

const DAY = "2026-12-12";
/** Attributes standing at these points, below `best` if they faded. */
const at = (points: AttributePoints, best = points): AttributeUpkeep => {
  const one = (a: keyof AttributePoints) => ({ total: points[a], best: Math.max(best[a], points[a]), fadesOn: null, recovering: false });
  return { STR: one("STR"), END: one("END"), DEX: one("DEX"), KNO: one("KNO"), FOC: one("FOC"), CHA: one("CHA") };
};
const ALL_ONE: AttributeLevels = { STR: 1, END: 1, DEX: 1, KNO: 1, FOC: 1, CHA: 1 };
const profile = (over: Partial<NonNullable<TrainingProfile>> = {}): TrainingProfile => ({
  birthYear: 2000,
  strengthFrequency: "RARELY",
  cardioFrequency: "RARELY",
  ...over,
});
/** The sessions in the doc's worked example: defaults of 30 minutes Light and 60 Heavy. */
const lightGym = (minutes: number) => logLoad({ attributePoints: 1, amount: minutes, defaultAmount: 30 });
const heavyGym = (minutes: number) => logLoad({ attributePoints: 3, amount: minutes, defaultAmount: 60 });
const log = (id: string, attribute: Attribute, load: number): LoadLog => ({ id, attribute, load });
const credit = (load: number, optimal = 1, age = 1) => dayCredit({ load, optimalLoad: optimal, ageMultiplier: age });

describe("load", () => {
  it("is the version's points, scaled by the amount", () => {
    expect(lightGym(30)).toBe(1);
    expect(lightGym(45)).toBe(1.5);
    expect(heavyGym(90)).toBe(4.5);
  });
});

describe("optimal load", () => {
  it("follows the attribute's level band", () => {
    const at = (level: number) => optimalLoad("KNO", level, null);
    expect([1, 4, 5, 9, 10, 14, 15, 20].map(at)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("starts from how often the player trains, for Strength and Endurance only", () => {
    const strong = profile({ strengthFrequency: "THREE_PLUS", cardioFrequency: "ONE_TO_TWO" });
    expect(optimalLoad("STR", 1, strong)).toBe(3);
    expect(optimalLoad("END", 1, strong)).toBe(2);
    expect(optimalLoad("DEX", 1, strong)).toBe(1);
    expect(optimalLoad("FOC", 1, strong)).toBe(1);
    expect(optimalLoad("STR", 1, profile())).toBe(1);
  });

  it("hands over to the attribute's own level once that's higher", () => {
    const strong = profile({ strengthFrequency: "THREE_PLUS" });
    expect([5, 10, 15].map((level) => optimalLoad("STR", level, strong))).toEqual([3, 3, 4]);
  });

  it("is 1, with no age adjustment, before the intake is answered", () => {
    for (const attribute of BUILT_ATTRIBUTES) {
      expect(optimalLoad(attribute, 1, null)).toBe(1);
      expect(ageMultiplier(attribute, null, DAY)).toBe(1);
    }
  });
});

describe("the age adjustment", () => {
  it("covers each age band", () => {
    const at = (age: number) => ageMultiplier("STR", profile({ birthYear: 2026 - age }), DAY);
    expect([18, 34, 35, 49, 50, 64, 65, 90].map(at)).toEqual([1, 1, 0.9, 0.9, 0.8, 0.8, 0.7, 0.7]);
  });

  it("is for the physical attributes only", () => {
    const older = profile({ birthYear: 1950 });
    expect(["STR", "END", "DEX"].map((a) => ageMultiplier(a as "STR", older, DAY))).toEqual([0.7, 0.7, 0.7]);
    expect(["KNO", "FOC", "CHA"].map((a) => ageMultiplier(a as "KNO", older, DAY))).toEqual([1, 1, 1]);
  });

  it("uses the year of the day being worked out", () => {
    const turning35 = profile({ birthYear: 1992 });
    expect(ageMultiplier("STR", turning35, "2026-12-31")).toBe(1);
    expect(ageMultiplier("STR", turning35, "2027-01-01")).toBe(0.9);
  });
});

describe("daily credit", () => {
  it("matches the worked example: 30, 45, 60 and 90-minute sessions", () => {
    expect(credit(lightGym(30))).toEqual({ points: 1.2, wellPaced: true });
    expect(credit(lightGym(45))).toEqual({ points: 1.45, wellPaced: true });
    // A 60-minute Moderate session has a load of 2.
    expect(credit(2)).toEqual({ points: 1.5, wellPaced: false });
    expect(credit(heavyGym(90))).toEqual({ points: 1.75, wellPaced: false });
  });

  it("gives full credit without the bonus below the optimal load", () => {
    expect(credit(0.5)).toEqual({ points: 0.5, wellPaced: false });
    expect(credit(0)).toEqual({ points: 0, wellPaced: false });
  });

  it("never gives more than 1.75 times the optimal load", () => {
    expect(credit(3).points).toBe(1.75);
    expect(credit(100).points).toBe(1.75);
    expect(credit(100, 4).points).toBe(7);
  });

  it("scales with the optimal load", () => {
    expect(credit(3, 3).points).toBe(3.6);
    expect(credit(1, 3)).toEqual({ points: 1, wellPaced: false });
  });

  it("makes a well-paced day worth the same at any age, for less load", () => {
    expect(credit(0.7, 1, 0.7)).toEqual({ points: 1.2, wellPaced: true });
    expect(credit(0.7, 1, 1).points).toBe(0.7);
    // Reaching three times the sweet spot also takes less.
    expect(credit(2.1, 1, 0.7).points).toBe(1.75);
  });

  it("credits a session split into several logs the same as one", () => {
    expect(credit(lightGym(15) + lightGym(15)).points).toBe(credit(lightGym(30)).points);
    // Ten 3-minute logs add up to 0.9999999999999999: still a full, Well-Paced session.
    const tenths = Array.from({ length: 10 }, () => lightGym(3)).reduce((a, b) => a + b, 0);
    expect(tenths).not.toBe(1);
    expect(credit(tenths)).toEqual({ points: 1.2, wellPaced: true });
  });
});

describe("attribute levels", () => {
  it("needs the totals in ATTRIBUTES, Attribute Levels", () => {
    expect(Array.from({ length: 20 }, (_, i) => attributePointsForLevel(i + 1))).toEqual([
      0, 3, 8, 15, 24, 46, 72, 102, 136, 174, 237, 306, 381, 462, 549, 673, 805, 945, 1093, 1249,
    ]);
  });

  it("starts at level 1 and goes up at each total", () => {
    expect(attributeProgress(0)).toEqual({ level: 1, points: 0, pointsIntoLevel: 0, pointsForNextLevel: 3 });
    expect(attributeProgress(2.9).level).toBe(1);
    expect(attributeProgress(3).level).toBe(2);
    expect(attributeProgress(25.2)).toEqual({ level: 5, points: 25.2, pointsIntoLevel: 1.2, pointsForNextLevel: 22 });
  });

  it("reaches a level that added-up credits land on exactly", () => {
    // 0.3 added 10 times falls just short of 3.
    const points = Array.from({ length: 10 }, () => 0.3).reduce((a, b) => a + b, 0);
    expect(points).toBeLessThan(3);
    expect(attributeProgress(points).level).toBe(2);
  });

  it("stops at level 20", () => {
    expect(attributeProgress(5000)).toMatchObject({ level: 20, pointsForNextLevel: null });
  });
});

describe("sessions to the next level", () => {
  const sessions = (points: number, optimal: number) => sessionsToNextLevel(attributeProgress(points), optimal);

  it("matches the pacing in ATTRIBUTES", () => {
    // From the start of levels 1, 4, 9, 14 and 19.
    expect(sessions(0, 1)).toBe(3);
    expect(sessions(15, 1)).toBe(8);
    expect(sessions(136, 2)).toBe(16);
    expect(sessions(462, 3)).toBe(24);
    expect(sessions(1093, 4)).toBe(33);
  });

  it("is at least 1 until the level is reached, and null at the top", () => {
    expect(sessions(2.9, 1)).toBe(1);
    expect(sessions(1249, 4)).toBeNull();
  });

  it("is fewer for a player whose sessions are bigger from the start", () => {
    expect(sessions(0, 3)).toBe(1);
  });
});

describe("load pools", () => {
  it("puts every attribute in exactly one pool", () => {
    const all = Object.values(LOAD_POOLS).flatMap((p) => p.attributes as readonly Attribute[]);
    expect([...all].sort()).toEqual([...BUILT_ATTRIBUTES, "VIT"].sort());
    expect(new Set(all).size).toBe(all.length);
    expect(["STR", "DEX", "FOC", "VIT"].map((a) => poolOf(a as Attribute))).toEqual([
      "PHYSICAL",
      "PHYSICAL",
      "MENTAL",
      "RECOVERY",
    ]);
  });

  it("takes the highest optimal load among its attributes, after the adjustments", () => {
    expect(poolOptimalLoads(ALL_ONE, null, DAY)).toEqual({ PHYSICAL: 1, MENTAL: 1, RECOVERY: null });
    expect(poolOptimalLoads({ ...ALL_ONE, DEX: 5, KNO: 10 }, null, DAY)).toMatchObject({ PHYSICAL: 2, MENTAL: 3 });
    const older = profile({ birthYear: 1970, cardioFrequency: "ONE_TO_TWO" });
    expect(poolOptimalLoads(ALL_ONE, older, DAY)).toMatchObject({ PHYSICAL: 1.6, MENTAL: 1 });
  });

  it("adds up the load of all its attributes", () => {
    const optimal = poolOptimalLoads(ALL_ONE, null, DAY);
    const logs = [log("gym", "STR", 1), log("tennis", "DEX", 2), log("study", "KNO", 0.5)];
    expect(poolFill("PHYSICAL", logs, optimal)).toBe(3);
    expect(poolFill("MENTAL", logs, optimal)).toBe(0.5);
  });

  it("never fills the Recovery pool", () => {
    const optimal = poolOptimalLoads(ALL_ONE, profile({ birthYear: 1950 }), DAY);
    const rest = Array.from({ length: 20 }, (_, i) => log(`rest${i}`, "VIT", 3));
    expect(poolFill("RECOVERY", rest, optimal)).toBe(0);
    expect(fullPools(rest, optimal).size).toBe(0);
    expect(new Set(logMultipliers(rest, optimal).values())).toEqual(new Set([1]));
    expect(questMultiplier({ attribute: "VIT", dayLogs: rest, questLogIds: new Set(), optimal })).toBe(1);
  });

  it("is full, for the room check, from its optimal load on", () => {
    const optimal = poolOptimalLoads(ALL_ONE, null, DAY);
    expect(fullPools([log("a", "STR", 0.99)], optimal)).toEqual(new Set());
    expect(fullPools([log("a", "STR", 0.5), log("b", "END", 0.5)], optimal)).toEqual(new Set(["PHYSICAL"]));
    // Ten short walks that only just add up.
    const walks = Array.from({ length: 10 }, (_, i) => log(`w${i}`, "END", 3 / 30));
    expect(fullPools(walks, optimal)).toEqual(new Set(["PHYSICAL"]));
  });

  it("fills sooner for an older player", () => {
    const optimal = poolOptimalLoads(ALL_ONE, profile({ birthYear: 1955 }), DAY);
    expect(fullPools([log("a", "STR", 0.7)], optimal)).toEqual(new Set(["PHYSICAL"]));
  });
});

describe("diminishing returns", () => {
  const optimal = poolOptimalLoads(ALL_ONE, null, DAY);

  it("pays 100%, 50%, 25%, then never less than 10%", () => {
    expect([0, 0.99, 1, 1.99, 2, 2.99, 3, 50].map(fillMultiplier)).toEqual([1, 1, 0.5, 0.5, 0.25, 0.25, 0.1, 0.1]);
  });

  it("TC-QUEST-012: the example in QUEST_SYSTEM pays 100%, then 50%, then 10%", () => {
    const gym = log("gym", "STR", 1);
    const tennis = log("tennis", "DEX", 2);
    const run = log("run", "END", 1);
    const pays = (attribute: Attribute, dayLogs: LoadLog[], own: string) =>
      questMultiplier({ attribute, dayLogs, questLogIds: new Set([own]), optimal });
    expect(pays("STR", [gym], "gym")).toBe(1);
    expect(pays("DEX", [gym, tennis], "tennis")).toBe(0.5);
    expect(pays("END", [gym, tennis, run], "run")).toBe(0.1);
    // The Mental pool still has all its room.
    expect(pays("FOC", [gym, tennis, run, log("focus", "FOC", 1)], "focus")).toBe(1);
  });

  it("pays a quest finished in two logs the same as in one", () => {
    const dayLogs = [log("other", "STR", 0.5), log("q1", "DEX", 1), log("q2", "DEX", 1)];
    expect(questMultiplier({ attribute: "DEX", dayLogs, questLogIds: new Set(["q1", "q2"]), optimal })).toBe(1);
  });

  it("gives a log the average of the bands its load covers", () => {
    const day = [log("first", "STR", 0.5), log("second", "END", 1), log("study", "KNO", 1), log("third", "DEX", 3)];
    const result = logMultipliers(day, optimal);
    expect(result.get("first")).toBe(1);
    // From 0.5 to 1.5 full: half at 100%, half at 50% (the example in ACTIVITY_CATALOG).
    expect(result.get("second")).toBe(0.75);
    expect(result.get("study")).toBe(1);
    // From 1.5 to 4.5: 0.5 at 50%, 1 at 25%, 1.5 at 10%.
    expect(result.get("third")).toBeCloseTo((0.25 + 0.25 + 0.15) / 3);
  });

  it("averages a log split in two the same as one", () => {
    const whole = logMultipliers([log("a", "STR", 0.5), log("b", "STR", 2)], optimal).get("b")!;
    const split = logMultipliers([log("a", "STR", 0.5), log("b1", "STR", 0.8), log("b2", "STR", 1.2)], optimal);
    expect((split.get("b1")! * 0.8 + split.get("b2")! * 1.2) / 2).toBeCloseTo(whole);
  });
});

describe("crediting a run of days", () => {
  const gym = (gameDate: string, amount: number) =>
    ({ gameDate, attribute: "STR", attributePoints: 1, amount, defaultAmount: 30, intensityScore: 5, earnsEffects: false }) as const;
  const days = (n: number, load: number) =>
    Array.from({ length: n }, (_, i) => ({ gameDate: `2026-12-${String(i + 1).padStart(2, "0")}`, attribute: "STR" as const, load, strain: 0 }));

  it("credits a 30-minute Light gym session 1.2, in one log or split in two", () => {
    const credit = (amounts: number[]) =>
      creditDays({ pointsBefore: NO_POINTS, loads: dayLoads(amounts.map((a) => gym(DAY, a))), answers: [], passedOver: [] });
    expect(credit([30]).credits).toEqual([{ gameDate: DAY, attribute: "STR", load: 1, strain: 0, points: 1.2 }]);
    expect(credit([10, 20])).toEqual(credit([30]));
    expect(credit([3, 3, 3, 3, 3, 3, 3, 3, 3, 3])).toEqual(credit([30]));
  });

  it("keeps days and attributes apart, and leaves out Vitality", () => {
    const loads = dayLoads([
      gym("2026-12-01", 30),
      gym("2026-12-02", 60),
      { ...gym("2026-12-02", 30), attribute: "KNO" },
      { ...gym("2026-12-02", 30), attribute: "VIT" },
    ]);
    expect(loads).toEqual([
      { gameDate: "2026-12-01", attribute: "STR", load: 1, strain: 0 },
      { gameDate: "2026-12-02", attribute: "STR", load: 2, strain: 0 },
      { gameDate: "2026-12-02", attribute: "KNO", load: 1, strain: 0 },
    ]);
  });

  it("uses the level at the start of each day, in date order", () => {
    // Level 5 needs 24 points: the optimal load goes from 1 to 2 the day after it's reached.
    const pointsBefore = { ...NO_POINTS, STR: 23.5 };
    const { credits, pointsAfter } = creditDays({ pointsBefore, loads: days(2, 2).reverse(), answers: [], passedOver: [] });
    expect(credits.map((c) => [c.gameDate, c.points])).toEqual([
      ["2026-12-01", 1.5],
      ["2026-12-02", 2.4],
    ]);
    expect(pointsAfter.STR).toBeCloseTo(27.4);
  });

  it("changes a later day's credit when an earlier day changes its level", () => {
    const last = (first: number) =>
      creditDays({
        pointsBefore: { ...NO_POINTS, STR: 23 },
        loads: [{ ...days(1, first)[0] }, { gameDate: "2026-12-02", attribute: "STR", load: 2, strain: 0 }],
        answers: [],
        passedOver: [],
      }).credits.at(-1)!.points;
    expect(last(0.5)).toBe(1.5);
    expect(last(1)).toBe(2.4);
  });

  it("uses the answers that counted on each day", () => {
    const answers = [
      { fromGameDate: "2026-12-03", profile: profile({ strengthFrequency: "THREE_PLUS" })! },
      { fromGameDate: "2026-12-02", profile: profile({ strengthFrequency: "ONE_TO_TWO" })! },
    ];
    expect(trainingOn(answers, "2026-12-01")).toBeNull();
    expect(trainingOn(answers, "2026-12-02")).toBe(answers[1].profile);
    expect(trainingOn(answers, "2026-12-09")).toBe(answers[0].profile);
    const { credits } = creditDays({ pointsBefore: NO_POINTS, loads: days(3, 3), answers, passedOver: [] });
    expect(credits.map((c) => c.points)).toEqual([1.75, 2.9, 3.6]);
  });

  describe("Overtrained", () => {
    const [ONE, TWO, THREE] = ["2026-12-01", "2026-12-02", "2026-12-03"];
    const day = (gameDate: string, strain = 0, attribute: "STR" | "END" = "STR") => ({ gameDate, attribute, load: 1, strain });
    const points = (loads: ReturnType<typeof day>[], more: { passedOver?: string[]; strainedBefore?: "STR" } = {}) =>
      creditDays({
        pointsBefore: NO_POINTS,
        loads,
        answers: [],
        passedOver: more.passedOver ?? [],
        strainedBefore: more.strainedBefore && { gameDate: "2026-11-30", attributes: [more.strainedBefore] },
      }).credits.map((c) => c.points);

    it("TC-BUFF-008: cuts a strained attribute's points by 25% the next day only", () => {
      expect(points([day(ONE, 3), day(TWO), day(THREE)])).toEqual([1.2, 0.9, 1.2]);
      expect(points([day(ONE, 2.99), day(TWO)])).toEqual([1.2, 1.2]);
      expect(points([day(ONE, 3), day(TWO, 0, "END")])).toEqual([1.2, 1.2]);
      expect(points([day(ONE, 3), day(THREE)])).toEqual([1.2, 1.2]);
    });

    it("carries on from the day before the first one credited", () => {
      expect(points([day(ONE), day(TWO)], { strainedBefore: "STR" })).toEqual([0.9, 1.2]);
      expect(points([day(TWO)], { strainedBefore: "STR" })).toEqual([1.2]);
    });

    it("lasts through a date a time zone change passed over", () => {
      expect(points([day(ONE, 3), day(THREE)], { passedOver: [TWO] })).toEqual([1.2, 0.9]);
    });

    it("adds up strain only for the body, from logs that can earn effects", () => {
      const hard = { ...gym(ONE, 60), intensityScore: 8, earnsEffects: true };
      const strain = (logs: Parameters<typeof dayLoads>[0]) => dayLoads(logs).map((d) => d.strain);
      expect(strain([hard, gym(ONE, 60)])).toEqual([3.2]);
      expect(strain([{ ...hard, attribute: "FOC" }])).toEqual([0]);
    });
  });

  it("drops a day with no load left", () => {
    expect(creditDays({ pointsBefore: NO_POINTS, loads: days(1, 0), answers: [], passedOver: [] })).toEqual({ credits: [], pointsAfter: NO_POINTS });
  });

  it("names only the attributes that went up", () => {
    const before = { ...NO_POINTS, STR: 2, END: 3 };
    expect(attributeLevelUps(at(before), at({ ...before, STR: 8, END: 2, KNO: 1 }))).toEqual([
      { attribute: "STR", from: 1, to: 3, restored: false },
    ]);
  });

  it("TC-FADE-002: an attribute that had faded is restored, not leveled up, until it passes its best", () => {
    const faded = at({ ...NO_POINTS, STR: 2 }, { ...NO_POINTS, STR: 3 });
    const ups = (points: number) => attributeLevelUps(faded, at({ ...NO_POINTS, STR: points }));
    expect(ups(3)).toEqual([{ attribute: "STR", from: 1, to: 2, restored: true }]);
    expect(ups(8)).toEqual([{ attribute: "STR", from: 2, to: 3, restored: false }]);
  });

  it("TC-FADE-001, 002: a day starts at the faded level, and its saved points are never doubled", () => {
    const start = { pointsBefore: { ...NO_POINTS, STR: 24, KNO: 24 }, passedOver: [] };
    const gym = dayLoads([{ attribute: "STR", gameDate: "2027-01-16", attributePoints: 1, amount: 30, defaultAmount: 30, intensityScore: 4, earnsEffects: false }]);
    const { credits } = creditDays({ ...start, loads: gym, answers: [], upkeepStartsOn: "2027-01-01" });
    const now = attributeUpkeep({ ...start, credits, startsOn: "2027-01-01", settledThrough: null, today: "2027-01-16" });
    // Level 5 was 24 points, so 23.52 is Level 4 again, with an optimal load of 1.
    expect(credits).toMatchObject([{ points: 1.2 }]);
    expect(now.STR).toMatchObject({ best: now.STR.total, recovering: false });
    expect(now.STR.total).toBeCloseTo(24.96);
    expect(now.KNO.total).toBeCloseTo(23.76);
  });
});

describe("TC-LOG-008: what each log added", () => {
  const share = (logs: LoadLog[], over: Partial<Parameters<typeof logCredits>[0]> = {}) => {
    const params = { logs, levels: ALL_ONE, profile: null, gameDate: DAY, overtrained: [], standing: at(NO_POINTS), ...over };
    return [...logCredits(params).values()];
  };

  it("a second session the same day adds less, and the shares are the day's whole credit", () => {
    const shares = share([log("a", "DEX", 1), log("b", "DEX", 1), log("c", "DEX", 1)]);
    // The first is well-paced. The second loses that bonus but earns half of its own.
    expect(shares).toEqual([
      { added: 1.2, total: 1.2 },
      { added: 0.3, total: 1.5 },
      { added: 0.25, total: 1.75 },
    ]);
    expect(credit(3).points).toBe(1.75);
  });

  it("a log that only uses up the Well-Paced bonus adds nothing", () => {
    expect(share([log("a", "STR", 1.5), log("b", "STR", 0.1)])[1]).toEqual({ added: 0, total: 1.3 });
  });

  it("past three times the optimal load there's nothing left to add", () => {
    expect(share([log("a", "STR", 4), log("b", "STR", 1)])[1].added).toBe(0);
  });

  it("each attribute adds up on its own, and Vitality's activities build none", () => {
    const logs = [log("a", "DEX", 1), log("water", "VIT", 1), log("b", "END", 1)];
    const credits = logCredits({ logs, levels: ALL_ONE, profile: null, gameDate: DAY, overtrained: [], standing: at(NO_POINTS) });
    expect(credits.get("b")).toEqual({ added: 1.2, total: 1.2 });
    expect(credits.has("water")).toBe(false);
  });

  it("a past day added to later ends where the attribute stands now", () => {
    const logs = [log("a", "DEX", 1), log("b", "DEX", 1), log("water", "VIT", 1)];
    const params = { logs, levels: ALL_ONE, profile: null, gameDate: DAY, overtrained: [], standing: at(NO_POINTS) };
    const moved = creditsEndingAt(logCredits(params), logs, at({ ...NO_POINTS, DEX: 4 }));
    expect(moved.get("a")).toEqual({ added: 1.2, total: 3.7 });
    expect(moved.get("b")).toEqual({ added: 0.3, total: 4 });
    expect(moved.has("water")).toBe(false);
  });

  it("starts from where the attribute stood, and Overtrained cuts it", () => {
    const standing = at({ ...NO_POINTS, STR: 5 });
    expect(share([log("a", "STR", 1)], { standing, overtrained: ["STR"] })).toEqual([{ added: 0.9, total: 5.9 }]);
  });

  it("counts double while the attribute is below its best", () => {
    const standing = at({ ...NO_POINTS, STR: 9 }, { ...NO_POINTS, STR: 10 });
    const shares = share([log("a", "STR", 0.3), log("b", "STR", 0.3)], { standing });
    expect(shares).toEqual([
      { added: 0.6, total: 9.6 },
      { added: 0.5, total: 10.1 },
    ]);
  });

  it("comes to what crediting the day saves", () => {
    const loads = [0.7, 1.1, 0.4];
    const shares = share(loads.map((load, i) => log(String(i), "END", load)), { profile: profile({ birthYear: 1970 }) });
    const { credits } = creditDays({
      pointsBefore: NO_POINTS,
      loads: [{ gameDate: DAY, attribute: "END", load: 2.2, strain: 0 }],
      answers: [{ fromGameDate: "2026-01-01", profile: profile({ birthYear: 1970 })! }],
      passedOver: [],
    });
    expect(shares.at(-1)!.total).toBeCloseTo(credits[0].points);
  });
});
