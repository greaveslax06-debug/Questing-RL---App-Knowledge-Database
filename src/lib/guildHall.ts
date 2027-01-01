// The guild hall's pictures and where each stands (round-13-art/README-part-2.md; R13.6 of
// docs/IMPLEMENTATION_SPEC.md). The server works out what's in the hall. The drawing is in GuildHall.tsx.

import type { DoorScene } from "./guildDoors";

/** One for each kind of achievement, and one for each life category. */
export const TROPHIES = ["level", "streak", "quest", "two-roads", "fitness", "health", "career", "education", "hobbies"] as const;
export type Trophy = (typeof TROPHIES)[number];

/** From resting glass to a full blaze. */
export type AttributeStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const STEPS = 7;

/** In the order of the rows in the orbs' pictures. */
export const ORB_ATTRIBUTES = ["STR", "END", "DEX", "KNO", "FOC", "CHA"] as const;
export type OrbAttribute = (typeof ORB_ATTRIBUTES)[number];

export const HALL = "/scenes/hall.webp";
export const ORBS = "/orbs/orbs.webp";
export const ORB_GLOWS = "/orbs/orb-glow.webp";
export const trophySrc = (trophy: Trophy) => `/trophies/${trophy}.webp`;
export const hearthSrc = (whiteGold: boolean) => `/fire/hearth${whiteGold ? "-white-gold" : ""}.webp`;

/** At the end of the day it's always night outside. */
export const HALL_DOORS: DoorScene = "night";

/** A spot in the painting, which is 390 by 844, as shares of it. */
type Place = { left: string; top: string };
const at = (x: number, y: number): Place => ({ left: `${(x / 390) * 100}%`, top: `${(y / 844) * 100}%` });

/** The middle of each orb's glass. */
const ORB_PLACES: Record<OrbAttribute, Place> = {
  STR: at(63, 582),
  END: at(104, 542),
  DEX: at(161, 520),
  KNO: at(229, 520),
  FOC: at(286, 542),
  CHA: at(327, 582),
};
export const orbPlace = (attribute: OrbAttribute) => ORB_PLACES[attribute];

/** Which part of the orbs' pictures shows: a step across, and an attribute down. */
export function orbPart(attribute: OrbAttribute, step: AttributeStep): string {
  const across = ((step - 1) / (STEPS - 1)) * 100;
  const down = (ORB_ATTRIBUTES.indexOf(attribute) / (ORB_ATTRIBUTES.length - 1)) * 100;
  return `${across}% ${down}%`;
}

/** Where a trophy's foot stands, and the middle of its name on the front of the wood below. */
export type Stand = { foot: Place; name: Place };
const stand = (x: number, foot: number, name: number): Stand => ({ foot: at(x, foot), name: at(x, name) });

const MANTEL = stand(195, 455, 477);
const SHELVES = [
  { foot: 227, name: 247 },
  { foot: 336, name: 356 },
];
/** How many a shelf holds, and where they stand when it holds fewer. */
const SPOTS: Record<1 | 2 | 3, readonly number[]> = { 1: [195], 2: [106, 284], 3: [106, 195, 284] };

/** Where each trophy stands, newest first: the mantel, then the top shelf from the left, then the lower one. */
export function stands(count: number): Stand[] {
  const places = count > 0 ? [MANTEL] : [];
  SHELVES.forEach(({ foot, name }, i) => {
    const held = Math.min(3, Math.max(0, count - 1 - i * 3)) as 0 | 1 | 2 | 3;
    if (held > 0) places.push(...SPOTS[held as 1 | 2 | 3].map((x) => stand(x, foot, name)));
  });
  return places;
}

/** For screen readers: "Strength: trained on 3 of the last 14 days". */
export const orbDescription = (orb: { name: string; days: number }, of: number) =>
  `${orb.name}: trained on ${orb.days} of the last ${of} days`;
