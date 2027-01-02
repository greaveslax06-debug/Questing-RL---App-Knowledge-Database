"use client";

import { useRef, useState, type CSSProperties } from "react";
import { figureSrc } from "@/lib/avatars";
import { DOORS_WAIT, DOOR_FIRE, DOOR_STEPS, doorSrc, fireSrc } from "@/lib/guildDoors";
import { HALL, HALL_DOORS, ORBS, ORB_GLOWS, hearthSrc, orbDescription, orbPart, orbPlace, stands, trophySrc } from "@/lib/guildHall";
import { DOORS } from "@/lib/sound";
import { DAY_PATH } from "@/lib/journey";
import type { HallView, JourneyView } from "@/lib/types";
import { DayJourney } from "./DayJourney";
import { sounds } from "./sounds";
import { Button, Figure, GuildDoors, Hearth, Picture, cx, usePictures } from "./ui";

// The guild hall (R13.6, round-13-art/screens/hall-*.jpg): the newest achievements on the mantel and the
// shelves, and an orb around the hearth for each attribute. The server says what's in it, and
// lib/guildHall.ts where each thing stands. Seeing it earns nothing. The day's journey (R13.7) plays in
// front of it and ends in it.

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
export function useHallPictures(hall: HallView, { doors, journey = false }: { doors: boolean; journey?: boolean }) {
  return usePictures([...picturesOf(hall), ...(doors ? DOOR_PICTURES : []), ...(journey ? [DAY_PATH] : [])], DOORS_WAIT);
}

/** Whether the device asks for reduced motion. There's no journey then: the finished hall shows at once. */
export const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function GuildHall(props: {
  hall: HallView;
  /** The last day's journey, for "See your day again". Null without one to see. */
  journey: JourneyView | null;
  /** The player comes in at the end of the journey or through the guild doors, or is inside at once. */
  arrives: "journey" | "doors" | "inside";
  onLeave: () => void;
  /** What the button that leaves says. */
  leave: string;
}) {
  const { hall, journey, arrives, onLeave } = props;
  const button = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const painting = useRef<HTMLDivElement>(null);
  const [watching, setWatching] = useState(arrives === "journey" && journey !== null);
  /** The journey has been seen here, so the orbs are as that day left them. */
  const [seen, setSeen] = useState(false);
  /** How many orbs the journey has lit so far. */
  const [lit, setLit] = useState(0);
  const shown = journey && (watching || seen) ? afterTheDay(hall, journey, watching ? lit : hall.orbs.length) : hall;
  return (
    <GuildDoors
      scene={HALL_DOORS}
      needs={picturesOf(hall)}
      opened={arrives !== "doors"}
      byThemselves
      onOpen={() => sounds.playDoors(DOORS.evening)}
      onLeave={onLeave}
      labelledBy="hall-title"
      focus={watching ? skip : button}
    >
      <div
        ref={room}
        inert={watching}
        className="h-full overflow-y-auto overflow-x-clip"
        style={watching ? ({ "--door-words": 0 } as CSSProperties) : undefined}
      >
        <div className="relative flex flex-col justify-between overflow-clip hall-size">
          <div ref={painting} className="hall-scene behind-doors">
            <Picture src={HALL} className="object-cover" />
            <Hearth whiteGold={shown.balanced} />
            <Orbs hall={shown} />
            <Trophies hall={hall} />
            {hall.avatar && <Figure avatar={hall.avatar} look={hall.look} className="hall-figure" />}
          </div>
          <div className="relative flex flex-col items-center text-over-scene door-words hall-title">
            <h2 id="hall-title" className="text-heading text-center text-4xl font-bold leading-none phone:text-5xl">
              Welcome home
            </h2>
            {journey && (
              <Button
                variant="link"
                className="text-base motion-reduce:hidden"
                onClick={() => {
                  room.current!.scrollTop = 0;
                  setLit(0);
                  setWatching(true);
                }}
              >
                See your day again
              </Button>
            )}
          </div>
          <div className="sticky bottom-0 px-4 pb-5 pt-6 door-words hall-floor clear-of-song phone:px-5">
            <Button ref={button} size="lg" onClick={onLeave} className="w-full">
              {props.leave}
            </Button>
          </div>
        </div>
      </div>
      {watching && journey && (
        <DayJourney
          journey={journey}
          needs={[...picturesOf(hall), ...DOOR_PICTURES]}
          room={room}
          painting={painting}
          skip={skip}
          onLit={setLit}
          onEnd={() => {
            setSeen(true);
            setWatching(false);
          }}
        />
      )}
    </GuildDoors>
  );
}

/** The hall as a day leaves it, with the first `lit` orbs at their new step and the rest still at the one before. */
function afterTheDay(hall: HallView, { orbs, balanced, balancedBefore }: JourneyView, lit: number): HallView {
  return {
    ...hall,
    orbs: orbs.map((orb, i) => ({ ...orb, step: i < lit ? orb.step : orb.before })),
    balanced: lit < orbs.length ? balancedBefore : balanced,
  };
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
