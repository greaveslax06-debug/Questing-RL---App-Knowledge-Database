import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HALL, HALL_DOORS, ORBS, ORB_ATTRIBUTES, ORB_GLOWS, TROPHIES, hearthSrc, orbDescription, orbPart, orbPlace, stands, trophySrc } from "./guildHall";

const read = (file: string) => readFileSync(`src/app/_components/${file}.tsx`, "utf8");
/** A place back in the painting's own 390 by 844. */
const spot = ({ left, top }: { left: string; top: string }) => [Math.round((parseFloat(left) * 390) / 100), Math.round((parseFloat(top) * 844) / 100)];

describe("TC-HALL-001: where the trophies stand", () => {
  const feet = (count: number) => stands(count).map((s) => spot(s.foot));

  it("the newest is on the mantel, then the top shelf fills from the left, then the lower one", () => {
    expect(feet(7)).toEqual([
      [195, 455],
      [106, 227],
      [195, 227],
      [284, 227],
      [106, 336],
      [195, 336],
      [284, 336],
    ]);
  });

  it("one on a shelf stands in the middle, and two stand left and right", () => {
    expect(feet(2).slice(1)).toEqual([[195, 227]]);
    expect(feet(3).slice(1)).toEqual([[106, 227], [284, 227]]);
    expect(feet(5).slice(4)).toEqual([[195, 336]]);
    expect(feet(6).slice(4)).toEqual([[106, 336], [284, 336]]);
  });

  it("with none yet, nothing stands there", () => {
    expect(stands(0)).toEqual([]);
    expect(stands(1)).toHaveLength(1);
  });

  it("each has its name below it, on the front of the wood", () => {
    for (const { foot, name } of stands(7)) {
      expect(spot(name)[0]).toBe(spot(foot)[0]);
      expect(spot(name)[1] - spot(foot)[1]).toBeGreaterThan(15);
    }
  });
});

describe("TC-HALL-001: the doors", () => {
  it("open onto the hall at the end of the day, by night, and not on a visit", () => {
    expect(HALL_DOORS).toBe("night");
    expect(read("EndDayScreen")).toMatch(/arrives=\{journey && !prefersStill\(\) \? "journey" : "doors"\}/);
    expect(read("HallScreen")).toMatch(/<GuildHall hall=\{hall\} journey=\{journey\} arrives="inside"/);
  });
});

describe("TC-HALL-002: the orbs", () => {
  it("show the step across and the attribute down", () => {
    expect(orbPart("STR", 1)).toBe("0% 0%");
    expect(orbPart("CHA", 7)).toBe("100% 100%");
    expect(orbPart("END", 4)).toBe("50% 20%");
  });

  it("stand around the hearth, each in its own place", () => {
    expect(ORB_ATTRIBUTES.map((a) => spot(orbPlace(a)))).toEqual([[63, 582], [104, 542], [161, 520], [229, 520], [286, 542], [327, 582]]);
  });

  it("say their attribute and its days", () => {
    expect(orbDescription({ name: "Strength", days: 3 }, 14)).toBe("Strength: trained on 3 of the last 14 days");
  });
});

describe("the hall's pictures", () => {
  it("are all there, and load quickly", () => {
    const most = [HALL, ORBS, ORB_GLOWS, hearthSrc(true), ...TROPHIES.map(trophySrc)];
    expect([...most, hearthSrc(false)].filter((src) => !existsSync(`public${src}`))).toEqual([]);
    expect(most.reduce((sum, src) => sum + statSync(`public${src}`).size, 0)).toBeLessThan(600_000);
  });
});
