// When each part of a reward screen plays, in milliseconds from when its pictures are ready
// (round-13-art/README.md, Quest complete and Level-up; R13.3 of docs/IMPLEMENTATION_SPEC.md). With
// reduced motion nothing waits: both screens show their final state.

export const QUEST_TIMING = {
  /** The picture brightens. */
  picture: 100,
  /** The seal starts to drop, and lands. The page dips as it does. */
  seal: 850,
  sealLands: 1080,
  /** The first bar fills, and how long after it each of the others does. */
  firstBar: 1450,
  betweenBars: 620,
  /** The lines under the bars. */
  lines: 3350,
} as const;

export const LEVEL_TIMING = {
  /** The clouds start to break open. */
  clouds: 500,
  embers: 1300,
  /** Its sound swells for 1.4 seconds first, so its big hit lands with the burst (round-12-sounds/README.md). */
  sound: 100,
  /** The burst of light, when the number and the look change. */
  burst: 1500,
  tier: 2050,
  /** What the level unlocks, one by one. */
  firstUnlock: 2400,
  betweenUnlocks: 260,
  button: 3300,
} as const;

/** How long a bar fills and its number counts. */
export const BAR_FILLS_FOR = 750;

/** Pictures that take longer than this to load don't hold the screen up. */
export const PICTURES_WAIT = 1500;

export const barFillsAt = (order: number) => QUEST_TIMING.firstBar + order * QUEST_TIMING.betweenBars;
export const unlockShowsAt = (order: number) => LEVEL_TIMING.firstUnlock + order * LEVEL_TIMING.betweenUnlocks;

/** The number beside a bar that's `share` full of its gain, from 0 to 1. A whole gain counts in whole numbers. */
export function countedSoFar(gain: number, share: number): number {
  const now = gain * Math.min(1, Math.max(0, share));
  return Number.isInteger(gain) ? Math.round(now) : Math.round(now * 10) / 10;
}
