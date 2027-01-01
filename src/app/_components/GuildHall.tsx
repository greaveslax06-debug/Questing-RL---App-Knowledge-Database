"use client";

import { useRef } from "react";
import { figureSrc } from "@/lib/avatars";
import { DOORS_WAIT, DOOR_FIRE, DOOR_STEPS, doorSrc, fireSrc } from "@/lib/guildDoors";
import { HALL, HALL_DOORS, ORBS, ORB_GLOWS, hearthSrc, orbDescription, orbPart, orbPlace, stands, trophySrc } from "@/lib/guildHall";
import { DOORS } from "@/lib/sound";
import type { HallView } from "@/lib/types";
import { sounds } from "./sounds";
import { Button, Figure, GuildDoors, Hearth, Picture, cx, usePictures } from "./ui";

// The guild hall (R13.6, round-13-art/screens/hall-*.jpg): the newest achievements on the mantel and the
// shelves, and an orb around the hearth for each attribute. The server says what's in it, and
// lib/guildHall.ts where each thing stands. Seeing it earns nothing.

const picturesOf = ({ trophies, balanced, avatar, look }: HallView) => [
  HALL,
  ORBS,
  ORB_GLOWS,
  hearthSrc(balanced),
  ...trophies.map((t) => trophySrc(t.trophy)),
  ...(avatar ? [figureSrc(avatar, look)] : []),
];
const DOOR_PICTURES = [...Array.from({ length: DOOR_STEPS }, (_, step) => doorSrc(HALL_DOORS, step)), fireSrc(DOOR_FIRE)];

/** Fetches the hall's pictures ahead, and says when they're there. */
export function useHallPictures(hall: HallView, { doors }: { doors: boolean }) {
  return usePictures([...picturesOf(hall), ...(doors ? DOOR_PICTURES : [])], DOORS_WAIT);
}

export function GuildHall(props: {
  hall: HallView;
  /** The guild doors open onto it. Without them, the player is in the hall at once. */
  doors: boolean;
  onLeave: () => void;
  /** What the button that leaves says. */
  leave: string;
}) {
  const { hall, onLeave } = props;
  const button = useRef<HTMLButtonElement>(null);
  return (
    <GuildDoors
      scene={HALL_DOORS}
      needs={picturesOf(hall)}
      opened={!props.doors}
      byThemselves
      onOpen={() => sounds.playDoors(DOORS.evening)}
      onLeave={onLeave}
      labelledBy="hall-title"
      focus={button}
    >
      <div className="h-full overflow-y-auto overflow-x-clip">
        <div className="relative flex flex-col justify-between overflow-clip hall-size">
          <div className="hall-scene behind-doors">
            <Picture src={HALL} className="object-cover" />
            <Hearth whiteGold={hall.balanced} />
            <Orbs hall={hall} />
            <Trophies hall={hall} />
            {hall.avatar && <Figure avatar={hall.avatar} look={hall.look} className="hall-figure" />}
          </div>
          <h2 id="hall-title" className="relative text-heading text-center text-4xl font-bold leading-none text-over-scene door-words hall-title phone:text-5xl">
            Welcome home
          </h2>
          <div className="sticky bottom-0 px-4 pb-5 pt-6 door-words hall-floor clear-of-song phone:px-5">
            <Button ref={button} size="lg" onClick={onLeave} className="w-full">
              {props.leave}
            </Button>
          </div>
        </div>
      </div>
    </GuildDoors>
  );
}

/** Each orb can be read out, so its color is never the only sign. */
function Orbs({ hall }: { hall: HallView }) {
  return (
    <ul aria-label="Your attributes">
      {hall.orbs.map((orb) => {
        const backgroundPosition = orbPart(orb.attribute, orb.step);
        return (
          <li key={orb.attribute}>
            <div
              role="img"
              aria-label={orbDescription(orb, hall.orbDays)}
              className="orb"
              style={{ ...orbPlace(orb.attribute), backgroundImage: `url(${ORBS})`, backgroundPosition }}
            />
            <div className="orb-glow" style={{ ...orbPlace(orb.attribute), backgroundImage: `url(${ORB_GLOWS})`, backgroundPosition }} />
          </li>
        );
      })}
    </ul>
  );
}

/** Newest first: the first stands on the mantel. With none yet, the shelves are empty. */
function Trophies({ hall }: { hall: HallView }) {
  const places = stands(hall.trophies.length);
  if (places.length === 0) return null;
  return (
    <ul aria-label="Your newest achievements">
      {hall.trophies.map(({ code, title, trophy }, i) => {
        const onMantel = i === 0;
        return (
          <li key={code}>
            <div className="trophy" style={places[i].foot}>
              <div className="trophy-shadow" />
              <Picture src={trophySrc(trophy)} className="object-contain" />
            </div>
            <p
              className={cx(
                "text-center font-semibold leading-tight text-over-scene door-words",
                onMantel ? "text-lg text-heading mantel-name" : "text-xs trophy-name phone:text-sm",
              )}
              style={places[i].name}
            >
              {onMantel && hall.newToday ? `New today: ${title}` : title}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
