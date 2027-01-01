import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOORS_OPEN_FOR, DOOR_FIRE, DOOR_STEPS, doorSrc, doorsAt, fireSizeOf, fireSrc, sceneAt, stepShows, valleySrc } from "./guildDoors";
import { FIRE_STAGES } from "./streaks";

const steps = Array.from({ length: DOOR_STEPS }, (_, i) => i);
const sizeOf = (src: string) => statSync(`public${src}`).size;
const read = (file: string) => readFileSync(`src/app/_components/${file}.tsx`, "utf8");

describe("TC-DOOR-001: day or night behind the doors", () => {
  it("is the sunny valley from 5:00 AM to 7:00 PM, and the moonlit one at other times", () => {
    // 4:50 AM, 5:00 AM, 8:00 AM, 6:50 PM, 7:10 PM and 10:00 PM.
    expect([4, 5, 8, 18, 19, 22].map(sceneAt)).toEqual(["night", "day", "day", "day", "night", "night"]);
  });
});

describe("TC-DOOR-001: the doors opening", () => {
  const moments = Array.from({ length: 61 }, (_, i) => doorsAt((i * DOORS_OPEN_FOR) / 60));

  it("start shut, with only the invitation over them", () => {
    expect(doorsAt(0)).toEqual({ step: 0, size: 1, doors: 1, beyond: 0.95, invitation: 1, words: 0 });
    expect(steps.map((i) => stepShows(i, 0))).toEqual([1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("end gone, with the valley in place and the words to read", () => {
    const end = doorsAt(DOORS_OPEN_FOR);
    expect(end).toEqual({ step: 9, size: 2.7, doors: 0, beyond: 1, invitation: 0, words: 1 });
    expect(doorsAt(DOORS_OPEN_FOR * 4)).toEqual(end);
  });

  it("only ever open further, and are wide open before the view goes through them", () => {
    for (const key of ["step", "size", "beyond", "words"] as const) {
      const values = moments.map((m) => m[key]);
      expect(values, key).toEqual([...values].sort((a, b) => a - b));
    }
    expect(doorsAt(1900).step).toBe(9);
    expect(doorsAt(1250).size).toBe(1);
    // They land at 2 seconds in their sound, before they fade.
    expect(doorsAt(2000).doors).toBe(1);
    expect(doorsAt(2500).words).toBe(0);
  });

  it("one picture fades over the next, which is whole behind it, so there's never a gap", () => {
    for (const { step } of moments) {
      const shown = steps.filter((i) => stepShows(i, step) > 0);
      expect(shown.length).toBeLessThanOrEqual(2);
      expect(stepShows(Math.min(Math.floor(step) + 1, 9), step)).toBe(1);
    }
    expect(stepShows(3, 3.25)).toBe(0.75);
    expect(stepShows(9, 9)).toBe(1);
  });
});

describe("TC-DOOR-001: the fire has the size for the streak", () => {
  it("grows at 3, 7, 30 and 100 days", () => {
    expect(FIRE_STAGES.map((stage) => [stage, fireSizeOf(stage)])).toEqual([[1, 1], [3, 2], [7, 3], [30, 4], [100, 5]]);
  });
});

describe("TC-DOOR-001: the pictures", () => {
  it("are all there, and a morning's set loads quickly", () => {
    for (const scene of ["day", "night"] as const) {
      const set = [...steps.map((step) => doorSrc(scene, step)), valleySrc(scene), fireSrc(DOOR_FIRE)];
      expect(set.filter((src) => !existsSync(`public${src}`))).toEqual([]);
      expect(set.reduce((sum, src) => sum + sizeOf(src), 0)).toBeLessThan(700_000);
    }
    for (const stage of FIRE_STAGES) expect(existsSync(`public${fireSrc(fireSizeOf(stage))}`)).toBe(true);
  });

  it("the drawn hall and brazier of before are gone", () => {
    for (const old of ["guild-hall-night", "brazier"]) expect(existsSync(`public/scenes/${old}.svg`)).toBe(false);
  });
});

describe("TC-DOOR-001: the tap", () => {
  it("plays the doors and starts the song, which no longer waits for Begin the day", () => {
    const login = read("DailyLogin");
    expect(login).toMatch(/onOpen=\{\(\) => \{\s*sounds\.playDoors\(DOORS\.morning\);\s*sounds\.playSong\(\);/);
    expect(read("SheetScreen")).not.toMatch(/playSong/);
  });

  it("shows each step over the next", () => {
    expect(read("ui/GuildDoors")).toMatch(/DOOR_STEPS - 1 - i/);
  });

  it("opens them at once when the device asks for less motion", () => {
    expect(read("ui/GuildDoors")).toMatch(/prefers-reduced-motion: reduce/);
  });
});
