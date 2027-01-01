import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BAR_FILLS_FOR, LEVEL_TIMING, QUEST_TIMING, barFillsAt, countedSoFar, unlockShowsAt } from "./rewardTiming";

describe("TC-REWARD-003: a finished quest", () => {
  it("the seal lands before the bars fill, one at a time in order", () => {
    expect(QUEST_TIMING.seal).toBeLessThan(QUEST_TIMING.sealLands);
    expect(QUEST_TIMING.sealLands).toBeLessThan(barFillsAt(0));
    expect([0, 1, 2].map(barFillsAt)).toEqual([1450, 2070, 2690]);
    expect(QUEST_TIMING.lines).toBeGreaterThan(barFillsAt(2));
  });

  it("a number counts up with its bar and ends on the gain itself", () => {
    expect([0, 0.5, 1, 1.4].map((share) => countedSoFar(27, share))).toEqual([0, 14, 27, 27]);
    expect(countedSoFar(1.5, 0.5)).toBe(0.8);
    expect(countedSoFar(1.5, 1)).toBe(1.5);
    expect(BAR_FILLS_FOR).toBe(750);
  });
});

describe("TC-REWARD-003: a level-up", () => {
  it("the clouds open, the light bursts, then the tier, the unlocks and the button come", () => {
    const { clouds, embers, burst, tier, firstUnlock, button } = LEVEL_TIMING;
    const order = [clouds, embers, burst, tier, firstUnlock, button];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect([0, 1, 2].map(unlockShowsAt)).toEqual([2400, 2660, 2920]);
  });
});

describe("TC-REWARD-003: the mountain", () => {
  it("has its two paintings at a size that loads quickly, and the old summit is gone", () => {
    for (const scene of ["dusk", "light"]) expect(statSync(`public/scenes/summit-${scene}.webp`).size).toBeLessThan(50_000);
    expect(existsSync("public/scenes/summit-dawn.svg")).toBe(false);
  });

  it("the level-up's big hit lands with the burst of light, 1.4 seconds into its sound", () => {
    expect(LEVEL_TIMING.sound + 1400).toBe(LEVEL_TIMING.burst);
    expect(readFileSync("round-12-sounds/README.md", "utf8")).toMatch(/`level-up\.mp3` \| .*the big hit lands at 1\.4 s/);
    expect(readFileSync("src/app/_components/ui/RewardScreen.tsx", "utf8")).toMatch(/LEVEL_TIMING\.sound\)/);
  });

  it("plays each sound with its scene, not as the screen opens", () => {
    const screens = readFileSync("src/app/_components/RewardScreens.tsx", "utf8");
    expect(screens).toMatch(/playEffect\("quest-complete"\)/);
    expect(screens).toMatch(/playEffect\("level-up"\)/);
    expect(readFileSync("src/app/_components/Moments.tsx", "utf8")).toMatch(/"quest" in moment \|\| "levelUp" in moment\) return null/);
  });
});
