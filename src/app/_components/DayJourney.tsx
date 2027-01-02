"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { formatClock, gainLine, logLine } from "@/lib/format";
import { DOORS_WAIT } from "@/lib/guildDoors";
import { HALL_DOORS } from "@/lib/guildHall";
import {
  DAY_PATH,
  DOORS_SOUND_AT,
  JOURNEY,
  PATH_WIDTH,
  SCREEN,
  broughtLines,
  dayShows,
  journeyDoorsAt,
  placesOnPath,
  questLine,
  reachedAt,
  sceneAt,
  slidAt,
  travelled,
  wordsAt,
  type JourneyScene,
} from "@/lib/journey";
import { DOORS } from "@/lib/sound";
import type { JourneyStop, JourneyView } from "@/lib/types";
import { JourneyPainter } from "./journeyPainter";
import { sounds } from "./sounds";
import { DoorPictures, FramedCard, Picture, cx, poseDoors, toneClass, usePictures } from "./ui";

// The day's journey (R13.7, round-13-art/screens/journey-*.jpg), in front of the guild hall. The orb crosses
// the painted day, flies through the evening's doors and splits into the hall's six orbs. It lasts 11
// seconds, and a tap skips it. The server says what the day held, and lib/journey.ts when everything plays.

/** The most time one frame can take, so a pause doesn't jump ahead. */
const LONGEST_FRAME = 100;

export function DayJourney(props: {
  journey: JourneyView;
  /** The pictures of the doors and the hall behind it. */
  needs: readonly string[];
  /** The hall, whose words fade in at the end, and its painting, where the orbs are. */
  room: RefObject<HTMLElement | null>;
  painting: RefObject<HTMLElement | null>;
  /** The button over the whole screen that skips it. */
  skip: RefObject<HTMLButtonElement | null>;
  /** How many of the hall's orbs have their new step. */
  onLit: (orbs: number) => void;
  onEnd: () => void;
}) {
  const { journey, room, painting, onEnd } = props;
  const ready = usePictures([DAY_PATH, ...props.needs], DOORS_WAIT);
  const day = useRef<HTMLDivElement>(null);
  const gate = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stops = useMemo(() => {
    const places = placesOnPath(journey.stops);
    return journey.stops.map((stop, i) => ({ stop, place: places[i], reached: reachedAt(places[i]) }));
  }, [journey]);
  const [card, setCard] = useState<number | null>(null);

  const show = useEffectEvent((scene: JourneyScene) => {
    setCard(scene.card);
    props.onLit(scene.lit);
  });
  const end = useEffectEvent(() => onEnd());

  useEffect(() => sounds.prepareDoors(DOORS.evening), []);

  useEffect(() => {
    if (ready === "no") return;
    if (ready === "late") return end();
    const drawing = canvas.current!;
    const lower = painting.current!.getBoundingClientRect().bottom - drawing.getBoundingClientRect().bottom;
    const painter = new JourneyPainter(drawing, stops, (lower / drawing.clientHeight) * SCREEN.height);
    const reached = stops.map((s) => s.reached);
    let scene: JourneyScene = { card: null, lit: 0 };
    let now = 0;
    let last: number | null = null;
    let knocked = false;
    let frame = requestAnimationFrame(function draw(time) {
      now += Math.min(LONGEST_FRAME, time - (last ?? time));
      last = time;
      if (now >= JOURNEY.ends) return end();
      painter.paint(now);
      day.current!.style.transform = `translateX(${(-slidAt(travelled(now)) / PATH_WIDTH) * 100}%)`;
      day.current!.style.opacity = String(dayShows(now));
      if (now >= JOURNEY.doors) poseDoors(gate.current!, journeyDoorsAt(now));
      room.current!.style.setProperty("--door-words", String(wordsAt(now)));
      if (!knocked && now >= DOORS_SOUND_AT) {
        knocked = true;
        sounds.playDoors(DOORS.evening);
      }
      const next = sceneAt(now, reached);
      if (next.card !== scene.card || next.lit !== scene.lit) {
        scene = next;
        show(next);
      }
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, stops, room, painting]);

  return (
    <div
      className={cx("absolute inset-0", ready !== "yes" && "bg-background")}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== "Escape") return;
        // Only the journey ends, not the visit to the hall.
        e.stopPropagation();
        onEnd();
      }}
    >
      <div className={cx(ready !== "yes" && "invisible")}>
        <DoorPictures ref={gate} scene={HALL_DOORS} step={0} />
        <div ref={day} className="day-painting">
          <Picture src={DAY_PATH} className="object-cover" />
        </div>
        <canvas ref={canvas} aria-hidden className="day-drawing" />
      </div>
      <div role="status" className="absolute inset-x-4 top-8 phone:inset-x-5 phone:top-10">
        {card !== null && <StopCard stop={journey.stops[card]} />}
      </div>
      <button ref={props.skip} type="button" aria-label="Skip to the guild hall" onClick={onEnd} className="absolute inset-0" />
    </div>
  );
}

/** What the orb is passing: the activity, what it built, and a line for everything else it brought. */
function StopCard({ stop }: { stop: JourneyStop }) {
  const quest = questLine(stop.questsCompleted);
  return (
    <FramedCard className="text-center">
      <p className="text-sm text-quiet">{formatClock(stop.doneAt)}</p>
      <p className="break-words font-display text-xl font-bold leading-tight text-heading phone:text-2xl">{logLine(stop)}</p>
      {stop.gain && <p className={cx("font-semibold text-tone", toneClass(stop.attribute))}>{gainLine(stop.gain)}</p>}
      {quest && <p className="font-semibold text-accent">{quest}</p>}
      {broughtLines(stop).map((line) => (
        <p key={line} className="break-words font-display text-lg font-bold leading-tight phone:text-xl">
          {line}
        </p>
      ))}
    </FramedCard>
  );
}
