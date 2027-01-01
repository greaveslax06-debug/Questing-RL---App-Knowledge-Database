// The guild doors and the valley behind them (round-13-art/README-part-2.md; R13.5 of
// docs/IMPLEMENTATION_SPEC.md): when each part moves, and which picture shows. The drawing is in
// ui/GuildDoors.tsx. With reduced motion nothing moves: the doors are open after the tap.

import { isNight } from "./sound";
import { FIRE_STAGES, type FireStage } from "./streaks";

/** The same hours as the sounds outdoors: night is from 7:00 PM to 5:00 AM. */
export type DoorScene = "day" | "night";
export const sceneAt = (hour: number): DoorScene => (isNight(hour) ? "night" : "day");

/** Milliseconds from the tap until the doors are behind the player. Their sound lands them at 2 seconds. */
export const DOORS_OPEN_FOR = 3000;

/** The doors have ten pictures: closed, then one for each step. The last stands open. */
export const DOOR_STEPS = 10;

/** "Tap to enter" waits this long for the pictures, in milliseconds. Without them, the tap opens the doors at once. */
export const DOORS_WAIT = 8000;

/** Slow at both ends, between two moments of the opening. */
function between(now: number, from: number, to: number): number {
  const x = Math.min(1, Math.max(0, (now - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

/** How everything stands this many milliseconds after the tap. */
export function doorsAt(now: number) {
  const walk = between(now, 0.42 * DOORS_OPEN_FOR, 0.92 * DOORS_OPEN_FOR);
  return {
    /** How far open they are, from 0 to the last step. Between two, the lower one fades over the next. */
    step: between(now, 0, 0.62 * DOORS_OPEN_FOR) ** 1.15 * (DOOR_STEPS - 1),
    /** The view moves through the doorway: the doors grow, then what's left of them fades. */
    size: 1 + 1.7 * walk * walk,
    doors: 1 - between(now, 0.78 * DOORS_OPEN_FOR, 0.98 * DOORS_OPEN_FOR),
    /** The valley comes a little closer. */
    beyond: 0.95 + 0.05 * between(now, 0.2 * DOORS_OPEN_FOR, DOORS_OPEN_FOR),
    /** "Tap to enter". */
    invitation: 1 - between(now, 0, 0.1 * DOORS_OPEN_FOR),
    /** The words and the button. */
    words: between(now, 0.86 * DOORS_OPEN_FOR, DOORS_OPEN_FOR),
  };
}

/** How clearly one of the ten pictures shows at a step. The next one is whole behind the one that fades. */
export function stepShows(picture: number, step: number): number {
  const now = Math.floor(step);
  if (picture === now) return now + 1 - step;
  return picture === now + 1 ? 1 : 0;
}

export const doorSrc = (scene: DoorScene, step: number) => `/doors/${scene}/doors-${step}.webp`;
export const valleySrc = (scene: DoorScene) => `/scenes/valley-${scene}.webp`;

/** The fire's pictures, from the smallest to the biggest: a sheet of 24 frames each. */
export type FireSize = 1 | 2 | 3 | 4 | 5;
export const fireSrc = (size: FireSize) => `/fire/streak-${size}.webp`;
export const fireSizeOf = (stage: FireStage) => (FIRE_STAGES.indexOf(stage) + 1) as FireSize;

/** The two braziers beside the doors burn the middle one. */
export const DOOR_FIRE: FireSize = 3;
