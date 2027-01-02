// The day's journey (round-13-art/README-part-2.md and code/journey.js; R13.7 of
// docs/IMPLEMENTATION_SPEC.md): when each part plays, and where the orb and the lights are. All places
// are on a screen of 390 by 844. journeyPainter.ts draws it, and DayJourney.tsx plays it.

import { DOORS_OPEN_FOR, doorsAt } from "./guildDoors";
import { ORB_ATTRIBUTES, type OrbAttribute } from "./guildHall";
import type { JourneyStop } from "./types";

export const DAY_PATH = "/scenes/day-path.webp";

/** The screen the places are on, and how wide the painting of the day is on it. */
export const SCREEN = { width: 390, height: 844 } as const;
export const PATH_WIDTH = 1040;

/** Milliseconds from the start. The doors land in their sound 2 seconds in, as in the morning. */
export const JOURNEY = { setsOff: 500, doors: 6800, hall: 8500, splits: 8950, words: 10200, ends: 11000 } as const;
const DOORS_SPEED = DOORS_OPEN_FOR / (JOURNEY.hall - JOURNEY.doors);
export const DOORS_SOUND_AT = JOURNEY.doors - Math.round(2000 * (1 - 1 / DOORS_SPEED));

/** A card shows a little before the orb gets there. */
const CARD_AHEAD = 330;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

/** How far along the path the orb is, from 0 to 1. It slows at the end. */
export function travelled(now: number): number {
  const x = clamp((now - JOURNEY.setsOff) / (JOURNEY.doors - JOURNEY.setsOff));
  return 0.8 * x + 0.2 * ease(x);
}

/** When the orb gets to a place on the path. */
export function reachedAt(place: number): number {
  let from: number = JOURNEY.setsOff;
  let to: number = JOURNEY.doors;
  for (let i = 0; i < 24; i++) {
    const middle = (from + to) / 2;
    if (travelled(middle) < place) from = middle;
    else to = middle;
  }
  return from;
}

/** Where the hours of the day are on the path: dawn near its start, and midnight under the stars. */
const HOURS: readonly (readonly [hour: number, place: number])[] = [
  [0, 0.05],
  [5, 0.06],
  [20, 0.88],
  [24, 0.96],
];
const FIRST = HOURS[0][1];
const LAST = HOURS[HOURS.length - 1][1];

/** How far apart two lights are kept, so each card can be read, when there's room for it. */
const APART = 0.1;
/** With too little room, an activity that brought something big keeps more of it than the others. */
const BIG = 2.5;

type Timed = Pick<JourneyStop, "share" | "questsCompleted" | "level" | "achievements">;
const isBig = (stop: Timed) => stop.questsCompleted > 0 || stop.level !== null || stop.achievements.length > 0;

/**
 * Where each activity waits on the path, in the order they were done: at its time, moved only as far as it
 * takes to keep them apart. A busy day has them closer together, so the journey never takes longer.
 */
export function placesOnPath(stops: readonly Timed[]): number[] {
  const wanted = stops.map(({ share }) => {
    const hour = share * 24;
    const i = Math.max(1, HOURS.findIndex(([h]) => hour <= h));
    const [[h0, p0], [h1, p1]] = [HOURS[i - 1], HOURS[i]];
    return p0 + ((p1 - p0) * (hour - h0)) / (h1 - h0);
  });
  const weights = stops.slice(0, -1).map((stop) => (isBig(stop) ? BIG : 1));
  const room = (LAST - FIRST) / weights.reduce((sum, w) => sum + w, 0);
  const gaps = weights.map((w) => Math.min(APART, w * room));

  const places = [...wanted];
  for (let i = 1; i < places.length; i++) places[i] = Math.max(places[i], places[i - 1] + gaps[i - 1]);
  for (let i = places.length - 1, limit = LAST; i >= 0; i--) {
    places[i] = Math.min(places[i], limit);
    if (i > 0) limit = places[i] - gaps[i - 1];
  }
  return places;
}

/** The height of the path along the painting. */
const ROAD: readonly (readonly [x: number, y: number])[] = [
  [0, 703], [90, 716], [140, 720], [230, 704], [300, 692], [400, 683], [480, 672], [560, 674], [640, 667], [720, 654], [860, 645], [960, 660], [1040, 680],
];

/** Where a place on the path is in the painting. */
export const alongPath = (place: number) => 46 + place * 850;

export function roadAt(x: number): number {
  const i = ROAD.findIndex(([end]) => x <= end);
  if (i <= 0) return ROAD[i === 0 ? 0 : ROAD.length - 1][1];
  const [[x0, y0], [x1, y1]] = [ROAD[i - 1], ROAD[i]];
  return y0 + (y1 - y0) * ease((x - x0) / (x1 - x0));
}

/** How far the painting has slid to the left, to keep the orb in the middle. */
export const slidAt = (place: number) => Math.max(0, Math.min(PATH_WIDTH - SCREEN.width, alongPath(place) - SCREEN.width / 2));

/**
 * Where the orb is on the screen, and its size: along the path, through the doors, then in the hall's
 * hearth. `drop` is how much lower the hall hangs on a screen too short for all of it.
 */
export function orbAt(now: number, drop: number): { x: number; y: number; size: number } {
  const place = travelled(now);
  const bob = Math.sin(now / 480) * 7;
  const x = alongPath(place) - slidAt(place);
  const above = roadAt(alongPath(place)) - 128;
  if (now < JOURNEY.doors) return { x, y: above + bob, size: 0.82 };
  const hearth = 590 + drop;
  if (now < JOURNEY.hall) {
    const k = ease((now - JOURNEY.doors) / 1500);
    return { x: x + (195 - x) * k, y: above + bob * (1 - k) - 34 * Math.sin(Math.PI * k) + (hearth - above) * k, size: 0.82 - 0.17 * k };
  }
  const k = ease((now - JOURNEY.hall) / 450);
  return { x: 195, y: hearth - 14 * k, size: 0.65 + 0.35 * k };
}

/** How the doors stand. They open faster than in the morning, because the orb is already flying. */
export const journeyDoorsAt = (now: number) => doorsAt((now - JOURNEY.doors) * DOORS_SPEED);

/** The day fades into the doors. */
export const dayShows = (now: number) => 1 - ease((now - JOURNEY.doors) / 500);

/** When each part of the orb sets off to its own orb, and how long it takes. They light one by one. */
export const splitsAt = (orb: number) => JOURNEY.splits + orb * 90;
export const SPLIT_TAKES = 760;
const LIT_AFTER = 720;

/** What shows besides the drawing. It changes only now and then, so the screen is only drawn again then. */
export type JourneyScene = {
  /** Whose card is up, or null. */
  card: number | null;
  /** How many of the six orbs have their new step. */
  lit: number;
};

export function sceneAt(now: number, reached: readonly number[]): JourneyScene {
  const passed = reached.filter((at) => now >= at - CARD_AHEAD).length;
  return {
    card: now < JOURNEY.doors && passed > 0 ? passed - 1 : null,
    lit: ORB_ATTRIBUTES.filter((_, i) => now >= splitsAt(i) + LIT_AFTER).length,
  };
}

export const wordsAt = (now: number) => clamp((now - JOURNEY.words) / (JOURNEY.ends - JOURNEY.words));

export type Light = readonly [red: number, green: number, blue: number];
/** The light of each orb, as in the art pack. */
const LIGHTS: Record<OrbAttribute, Light> = {
  STR: [255, 74, 54],
  END: [40, 214, 110],
  DEX: [255, 140, 40],
  KNO: [70, 140, 255],
  FOC: [158, 92, 255],
  CHA: [255, 206, 84],
};
/** Vitality has no orb while it's on hold. Its light is the grey of its stone. */
const PALE: Light = [206, 212, 222];
export const QUEST_LIGHT: Light = [255, 214, 120];
export const lightOf = (attribute: string): Light => LIGHTS[attribute as OrbAttribute] ?? PALE;

/** How bright an activity's light is, from its points: about 1 for a short session, and never more than 4. */
export function brightnessOf(gain: JourneyStop["gain"]): number {
  if (gain === null) return 1;
  return gain.added === 0 ? 0.3 : Math.min(4, Math.max(0.6, gain.added));
}

/** The lines under an activity's name and gain, one for everything else it brought. */
export function broughtLines({ level, achievements }: Pick<Timed, "level" | "achievements">): string[] {
  return [
    ...(level === null ? [] : [`Level ${level}`]),
    ...achievements.map((title) => `Achievement: ${title}`),
  ];
}

/** "Quest complete", or null without one. */
export function questLine(questsCompleted: number): string | null {
  if (questsCompleted === 0) return null;
  return questsCompleted === 1 ? "Quest complete" : `${questsCompleted} quests complete`;
}
