"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { DOORS_OPEN_FOR, DOORS_WAIT, DOOR_FIRE, DOOR_STEPS, doorSrc, doorsAt, fireSrc, stepShows, type DoorScene } from "@/lib/guildDoors";
import { cx } from "./cx";
import { pictureLoads } from "./Scene";
import { MovingFire } from "./StreakFire";

// The guild doors (R13.5), over the whole screen. They wait closed until the player taps, then open and
// let the view through to what's behind them. lib/guildDoors.ts says how everything stands at each moment.

type Phase = "closed" | "opening" | "open";

/** The last step is at the bottom, so each one fades over the next. */
const STEPS = Array.from({ length: DOOR_STEPS }, (_, i) => DOOR_STEPS - 1 - i);
const CLOSED = doorsAt(0);
const OPEN = doorsAt(DOORS_OPEN_FOR);

export function GuildDoors(props: {
  scene: DoorScene;
  /** The pictures behind the doors, which have to be there before they open. */
  needs: readonly string[];
  /** The player opened them before, such as on the screen they came from. */
  opened: boolean;
  onOpen: () => void;
  /** Escape, once they're open. */
  onLeave: () => void;
  /** The dialog's title and what it says, by id. They count once the doors are open. */
  labelledBy: string;
  describedBy: string;
  /** What the keyboard goes to once they're open. */
  focus: RefObject<HTMLElement | null>;
  /** The painted scene behind them. It fills the box it's in, which is as big as the doors. */
  behind: ReactNode;
  /** The words at the top, over the scene. */
  top: ReactNode;
  /** The words and the button under the scene. It stands higher when these need the room. */
  children: ReactNode;
}) {
  const { scene, opened, focus } = props;
  const [phase, setPhase] = useState<Phase>(opened ? "open" : "closed");
  const [ready, setReady] = useState<"no" | "yes" | "late">("no");
  const invitation = useRef<HTMLButtonElement>(null);
  const gate = useRef<HTMLDivElement>(null);
  const beyond = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const needed = props.needs.join(" ");

  useEffect(() => {
    let here = true;
    const pictures = [...STEPS.map((step) => doorSrc(scene, step)), fireSrc(DOOR_FIRE), ...needed.split(" ")];
    const tooLong = setTimeout(() => setReady((now) => (now === "no" ? "late" : now)), DOORS_WAIT);
    void Promise.all(pictures.map(pictureLoads)).then(() => here && setReady("yes"));
    return () => {
      here = false;
      clearTimeout(tooLong);
    };
  }, [scene, needed]);

  useEffect(() => {
    if (phase === "closed" && ready !== "no") invitation.current?.focus({ preventScroll: true });
    if (phase === "open") focus.current?.focus({ preventScroll: true });
  }, [phase, ready, focus]);

  useEffect(() => {
    if (phase !== "opening") return;
    let start: number | null = null;
    let frame = requestAnimationFrame(function draw(time) {
      start ??= time;
      if (time - start >= DOORS_OPEN_FOR) return setPhase("open");
      const now = doorsAt(time - start);
      const doors = gate.current!;
      doors.style.transform = `scale(${now.size})`;
      doors.style.opacity = String(now.doors);
      STEPS.forEach((step, i) => ((doors.children[i] as HTMLElement).style.opacity = String(stepShows(step, now.step))));
      beyond.current!.style.transform = `scale(${now.beyond})`;
      invitation.current!.style.opacity = String(now.invitation);
      top.current!.style.opacity = words.current!.style.opacity = String(now.words);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const open = () => {
    if (phase !== "closed" || ready === "no") return;
    const still = ready === "late" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase(still ? "open" : "opening");
    props.onOpen();
  };

  // While they open, the styles come from the frames above, so these stay as they were.
  const pose = phase === "open" ? OPEN : CLOSED;
  const shut = phase !== "open";
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={shut ? "The guild doors" : undefined}
      aria-labelledby={shut ? undefined : props.labelledBy}
      aria-describedby={shut ? undefined : props.describedBy}
      onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && (phase === "open" ? props.onLeave() : open())}
      className="fixed inset-0 z-50 bg-background"
    >
      <div className="relative mx-auto h-full max-w-md overflow-hidden scene-size">
        <div className="h-full overflow-y-auto">
          <div className="flex h-full min-h-fit flex-col overflow-clip">
            <div className="relative min-h-56 flex-1 @container-size/sky">
              <div ref={beyond} className="scene-behind" style={{ transform: `scale(${pose.beyond})` }}>
                {props.behind}
              </div>
              <div ref={top} inert={shut} className="relative" style={{ opacity: pose.words }}>
                {props.top}
              </div>
            </div>
            <div ref={words} inert={shut} className="relative shrink-0" style={{ opacity: pose.words }}>
              {props.children}
            </div>
          </div>
        </div>
        {shut && (
          <>
            <div ref={gate} className="scene-doors">
              {STEPS.map((step) => (
                <Image
                  key={step}
                  src={doorSrc(scene, step)}
                  alt=""
                  fill
                  unoptimized
                  loading="eager"
                  // Each is drawn whole the moment it shows, so the doors never blink.
                  decoding="sync"
                  style={{ opacity: stepShows(step, pose.step) }}
                />
              ))}
              <MovingFire size={DOOR_FIRE} className="door-fire door-fire-left" />
              <MovingFire size={DOOR_FIRE} className="door-fire door-fire-right" later />
            </div>
            <button
              ref={invitation}
              type="button"
              onClick={open}
              aria-disabled={ready === "no"}
              inert={phase === "opening"}
              className="absolute inset-0 flex flex-col items-center justify-end px-4 pb-song-spot"
            >
              <span
                className={cx(
                  "mb-4 font-display text-3xl font-bold text-heading text-over-scene",
                  ready === "no" ? "opacity-0" : "motion-safe:animate-appear",
                )}
              >
                Tap to enter
              </span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
