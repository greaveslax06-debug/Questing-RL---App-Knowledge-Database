import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ORB_ATTRIBUTES } from "./guildHall";
import {
  DAY_PATH,
  DOORS_SOUND_AT,
  JOURNEY,
  broughtLines,
  brightnessOf,
  dayShows,
  journeyDoorsAt,
  orbAt,
  placesOnPath,
  questLine,
  reachedAt,
  roadAt,
  sceneAt,
  slidAt,
  splitsAt,
  travelled,
  wordsAt,
} from "./journey";

const at = (hour: number, brought: Partial<{ questsCompleted: number; level: number; achievements: string[] }> = {}) => ({
  share: hour / 24,
  questsCompleted: 0,
  level: null,
  achievements: [],
  ...brought,
});
const gaps = (places: readonly number[]) => places.slice(1).map((p, i) => p - places[i]);

describe("TC-JOURNEY-001: where the activities wait", () => {
  it("is at their time of day, from dawn to the stars", () => {
    const [run, reading, quest, meditation] = placesOnPath([at(7), at(12), at(17, { questsCompleted: 1 }), at(24)]);
    expect([run, reading, quest, meditation].map((p) => Math.round(p * 100))).toEqual([17, 44, 72, 96]);
    expect(placesOnPath([at(13)])[0]).toBeCloseTo(0.497, 2);
  });

  it("keeps activities done close together apart, in order, and moves no other", () => {
    const places = placesOnPath([at(8), at(12), at(12.1), at(12.1), at(20)]);
    expect(Math.min(...gaps(places))).toBeCloseTo(0.1);
    expect(places[0]).toBe(placesOnPath([at(8)])[0]);
    expect(places[4]).toBe(placesOnPath([at(20)])[0]);
  });

  it("makes room at the end for several done after midnight", () => {
    const places = placesOnPath([at(23), at(24), at(24), at(24)]);
    expect(places.map((p) => Math.round(p * 100))).toEqual([66, 76, 86, 96]);
  });

  it("fits 30 logs on the same path, and gives the big ones more room", () => {
    const busy = Array.from({ length: 30 }, (_, i) => at(18 + i / 30, i === 10 ? { level: 5 } : {}));
    const places = placesOnPath(busy);
    expect(places[0]).toBeGreaterThanOrEqual(0.05 - 1e-9);
    expect(places[29]).toBeLessThanOrEqual(0.96 + 1e-9);
    expect(Math.min(...gaps(places))).toBeGreaterThan(0.02);
    expect(gaps(places)[10]).toBeCloseTo(2.5 * gaps(places)[9]);
  });
});

describe("TC-JOURNEY-001: when it plays", () => {
  it("takes about 10 seconds, however much the day held", () => {
    expect(JOURNEY.ends).toBe(11_000);
    for (const stops of [[at(13)], Array.from({ length: 30 }, () => at(24))]) {
      const reached = placesOnPath(stops).map(reachedAt);
      expect(reached[0]).toBeGreaterThan(JOURNEY.setsOff);
      expect(reached.at(-1)).toBeLessThan(JOURNEY.doors);
      // Every card shows, and none after the doors have come.
      expect(new Set(Array.from({ length: 6800 }, (_, now) => sceneAt(now, reached).card)).size).toBe(stops.length + 1);
      expect(sceneAt(JOURNEY.doors, reached).card).toBeNull();
    }
  });

  it("travels the whole path, and gets to a place when it says", () => {
    expect([travelled(0), travelled(JOURNEY.doors)]).toEqual([0, 1]);
    for (const place of [0.1, 0.5, 0.96]) expect(travelled(reachedAt(place))).toBeCloseTo(place, 4);
  });

  it("the orb never jumps, from the path to the hearth, on a short screen too", () => {
    for (const drop of [0, 75]) {
      for (let now = 16; now < JOURNEY.ends; now += 16) {
        const [a, b] = [orbAt(now - 16, drop), orbAt(now, drop)];
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(12);
      }
      expect(orbAt(JOURNEY.splits, drop)).toMatchObject({ x: 195, y: 576 + drop });
    }
  });

  it("slides the painting no further than its edges", () => {
    expect([slidAt(0), slidAt(1)]).toEqual([0, 650]);
    expect([roadAt(0), roadAt(140), roadAt(1040)]).toEqual([703, 720, 680]);
  });

  it("the doors start closed as the day fades, and are behind the orb once it's in the hall", () => {
    expect(dayShows(JOURNEY.doors)).toBe(1);
    expect(dayShows(JOURNEY.doors + 500)).toBe(0);
    expect(journeyDoorsAt(JOURNEY.doors)).toMatchObject({ step: 0, size: 1, doors: 1 });
    expect(journeyDoorsAt(JOURNEY.hall)).toMatchObject({ doors: 0 });
    expect(DOORS_SOUND_AT).toBeLessThan(JOURNEY.doors);
  });

  it("lights the orbs one by one, then the words fade in", () => {
    const lit = (now: number) => sceneAt(now, []).lit;
    expect([lit(9600), lit(9680), lit(JOURNEY.words)]).toEqual([0, 1, ORB_ATTRIBUTES.length]);
    expect(splitsAt(1)).toBeGreaterThan(splitsAt(0));
    expect([wordsAt(JOURNEY.words), wordsAt(JOURNEY.ends)]).toEqual([0, 1]);
  });
});

describe("TC-JOURNEY-001: what an activity shows", () => {
  it("is brighter for a bigger gain, and still shows without one", () => {
    const of = (added: number) => brightnessOf({ name: "Strength", added });
    expect(of(0)).toBeGreaterThan(0);
    expect(of(0.5)).toBeGreaterThan(of(0));
    expect([of(1) < of(2), of(2) < of(3), of(40)]).toEqual([true, true, 4]);
    expect(brightnessOf(null)).toBe(1);
  });

  it("has a line for everything it brought", () => {
    expect([0, 1, 2].map(questLine)).toEqual([null, "Quest complete", "2 quests complete"]);
    expect(broughtLines({ level: 13, achievements: ["Two Roads", "Adventurer"] })).toEqual([
      "Level 13",
      "Achievement: Two Roads",
      "Achievement: Adventurer",
    ]);
    expect(broughtLines({ level: null, achievements: [] })).toEqual([]);
  });
});

describe("the journey in the app", () => {
  const read = (file: string) => readFileSync(new URL(`../app/_components/${file}.tsx`, import.meta.url), "utf8");

  it("has its painting, and not too big a one", () => {
    expect(existsSync(`public${DAY_PATH}`)).toBe(true);
    expect(statSync(`public${DAY_PATH}`).size).toBeLessThan(150_000);
  });

  it("isn't there with reduced motion", () => {
    expect(read("GuildHall")).toMatch(/prefers-reduced-motion: reduce/);
    for (const screen of ["EndDayScreen", "MorningJourney"]) expect(read(screen)).toMatch(/prefersStill\(\)/);
    expect(read("GuildHall")).toMatch(/motion-reduce:hidden/);
  });
});
