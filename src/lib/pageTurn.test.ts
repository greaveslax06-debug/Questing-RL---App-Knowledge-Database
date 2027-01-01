import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PAGE_TURN, dipAt, foldAt, poseAt, stripEdges, wayTo } from "./pageTurn";

const edges = stripEdges(375);
/** How far over the page is at its right edge, in degrees. */
const over = (share: number, way: "forward" | "back") =>
  poseAt(foldAt(share, way), edges).strips.reduce((sum, strip) => sum + strip.folds, 0);

describe("TC-PAGE-001: which way a page turns", () => {
  it("forward to a later tab, back to an earlier one, and not at all to the same one", () => {
    expect([0, 1, 2, 3].map((to) => wayTo(1, to))).toEqual(["back", null, "forward", "forward"]);
  });

  it("in under a second, and it has landed before the turn is over", () => {
    expect(PAGE_TURN.lasts).toBeLessThan(1000);
    expect(PAGE_TURN.lands.forward).toBeLessThan(PAGE_TURN.lasts);
    expect(PAGE_TURN.lands.back).toBeLessThan(PAGE_TURN.lasts);
  });
});

describe("TC-PAGE-001: the page's shape", () => {
  it("covers the whole page with whole pixels, on any phone", () => {
    for (const width of [320, 375, 390, 448]) {
      const across = stripEdges(width);
      expect([across[0], across[across.length - 1]]).toEqual([0, width]);
      expect(across.every(Number.isInteger)).toBe(true);
      expect(Math.min(...across.slice(1).map((end, i) => end - across[i]))).toBeGreaterThan(10);
    }
  });

  it("going forward, it starts flat above the bar and ends turned all the way over", () => {
    const flat = poseAt(foldAt(0, "forward"), edges);
    expect(over(0, "forward")).toBe(0);
    expect(flat.strips.every((s) => s.reaches[0] === 0 && s.reaches[1] === 0 && s.front!.dark[1] < 1e-9 && s.back === null)).toBe(true);
    expect(flat.shadow.strength).toBe(0);
    expect(over(1, "forward")).toBeCloseTo(172);
    expect(poseAt(foldAt(1, "forward"), edges).strips.every((s) => s.front === null)).toBe(true);
  });

  it("sweeps over the bottom bar as it lifts, from its right edge", () => {
    const { strips } = poseAt(foldAt(0.4, "forward"), edges);
    expect(strips[0].reaches[0]).toBe(0);
    expect(strips[strips.length - 1].reaches[1]).toBe(1);
  });

  it("going back is the same turn in reverse, and ends flat", () => {
    for (const share of [0, 0.25, 0.6]) expect(foldAt(share, "back")).toBe(foldAt(1 - share, "forward"));
    expect(over(1, "back")).toBe(0);
  });

  it("the page underneath dips as it lands, and lies still before and after", () => {
    expect([-1, 0, 280, 900].map(dipAt)).toEqual([0, 0, 0, 0]);
    expect(dipAt(40)).toBeGreaterThan(0.4);
  });
});

describe("TC-PAGE-001: the turn in the app", () => {
  const bar = readFileSync("src/app/_components/TabBar.tsx", "utf8");

  it("stops for the switch in Settings and for reduced motion, sound and buzz with it", () => {
    expect(bar).toMatch(/switches\.isOn\("turn"\) && !window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches/);
    // Both come from the turn itself, so there's none without it.
    expect(bar).toMatch(/onStart: \(\) => sounds\.playPage\(\)/);
    expect(bar).toMatch(/onLand: \(\) => navigator\.vibrate\?\.\(PAGE_TURN\.buzz\)/);
  });

  it("only the bottom bar turns pages", () => {
    expect(readFileSync("src/app/_components/ui/Tabs.tsx", "utf8")).not.toMatch(/pageTurn/i);
  });
});
