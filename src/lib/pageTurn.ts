// The turning page (R13.4 of docs/IMPLEMENTATION_SPEC.md; round-13-art/page-turn): when it lands, and
// the shape it has at each moment. The page is thin strips side by side that bend around a moving
// fold. Going forward, the old screen lifts off the new one. Going back plays it in reverse, so the
// new screen comes down over the old one. pageTurner.ts draws it.

export type Way = "forward" | "back";

/** Milliseconds. */
export const PAGE_TURN = { lasts: 900, lands: { forward: 620, back: 750 }, buzz: 14 } as const;

/** A tap during a turn speeds up the rest of it, so the last tab tapped is never far away. */
export const HURRY = 2.5;

/** How many strips the page is made of. */
const STRIPS = 24;

/** Where each strip starts across a page, and where the last one ends. Whole pixels, so no line shows between two. */
export function stripEdges(width: number): number[] {
  return Array.from({ length: STRIPS + 1 }, (_, i) => Math.round((i * width) / STRIPS));
}

/** Which way the page turns between two tabs, counted from the left. Null when it's the same tab. */
export function wayTo(from: number, to: number): Way | null {
  if (from === to) return null;
  return to > from ? "forward" : "back";
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const sine = (degrees: number) => Math.sin((degrees * Math.PI) / 180);

/** Where the fold is with the page lying flat, and with it turned all the way over. The page itself is 0 to 1. */
const FLAT = 1.46;
const GONE = -0.3;
/** Half the width of the bend, and how far over the page goes, in degrees. */
const BEND = 0.46;
const OVER = 172;

/** The fold's place at a share of the turn, from 0 to 1. */
export function foldAt(share: number, way: Way): number {
  const lifted = clamp(way === "forward" ? share : 1 - share);
  return FLAT + (GONE - FLAT) * (0.5 * lifted + 0.5 * smooth(lifted));
}

/** Something at a strip's left edge and at its right one. */
type Edges = readonly [number, number];

export type StripPose = {
  /** Degrees this strip is folded from the one before it. */
  folds: number;
  /** How far each edge reaches down over the bottom bar, from 0 to 1. A page lying flat ends above it. */
  reaches: Edges;
  /** Shadow and shine on each side, from 0 to 1. Null for a side that can't be seen. */
  front: { dark: Edges; light: Edges } | null;
  back: { dark: Edges; light: Edges } | null;
};

export type PagePose = {
  strips: StripPose[];
  /** The shadow the page throws on the one under it: where the page ends, in pixels, and how strong it is. */
  shadow: { x: number; strength: number };
};

const DISTANCE = 1500;
/** Pixels off the page below at which it's all the way over the bar, and at which its shadow is full. */
const OVER_BAR = 22;
const HIGH = 70;

const peak = (angle: number, at: number, width: number) => Math.exp(-(((angle - at) / width) ** 2));
const frontDark = (angle: number) => 0.66 * sine(Math.min(angle, 90)) ** 1.5;
const frontLight = (angle: number) => 0.17 * peak(angle, 24, 13);
const backDark = (angle: number) => 0.1 + 0.62 * Math.max(0, sine(angle));
const backLight = (angle: number) => 0.11 * peak(angle, 146, 16);

/** The shape of a page with these edges when its fold is at `fold`. */
export function poseAt(fold: number, edges: readonly number[]): PagePose {
  const width = edges[edges.length - 1];
  const angleAt = (place: number) => OVER * smooth((place - fold + BEND) / (2 * BEND));
  let before = 0;
  let x = 0;
  let height = 0;
  let farthest = 0;
  let highest = 0;
  let reached = 0;
  const strips = edges.slice(1).map((end, i): StripPose => {
    const start = edges[i];
    const wide = end - start;
    const angle = angleAt((start + end) / 2 / width);
    const left = angleAt(start / width);
    const right = angleAt(end / width);
    x += wide * sine(90 - angle);
    height += wide * sine(angle);
    farthest = Math.max(farthest, (x * DISTANCE) / Math.max(500, DISTANCE - height));
    highest = Math.max(highest, height);
    const reach = smooth(height / OVER_BAR);
    const pose: StripPose = {
      folds: angle - before,
      reaches: [reached, reach],
      front: angle < 92 ? { dark: [frontDark(left), frontDark(right)], light: [frontLight(left), frontLight(right)] } : null,
      // Seen from behind, its right edge is on the left.
      back: angle > 80 ? { dark: [backDark(right), backDark(left)], light: [backLight(right), backLight(left)] } : null,
    };
    before = angle;
    reached = reach;
    return pose;
  });
  return { strips, shadow: { x: farthest, strength: Math.min(1, highest / HIGH) * clamp(farthest / 110) } };
}

/** How far the page underneath dips when this one lands, from 1 to a little above it and back, `since` milliseconds after. */
export function dipAt(since: number): number {
  const share = since / 280;
  return share > 0 && share < 1 ? Math.exp(-3.2 * share) * Math.sin(share * 8) : 0;
}
