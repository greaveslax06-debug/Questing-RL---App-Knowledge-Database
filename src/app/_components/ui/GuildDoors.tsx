"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { DOORS_OPEN_FOR, DOORS_WAIT, DOOR_FIRE, DOOR_STEPS, doorSrc, doorsAt, fireSrc, stepShows, type DoorScene } from "@/lib/guildDoors";
import { cx } from "./cx";
import { usePictures } from "./Scene";
import { MovingFire } from "./StreakFire";

// The guild doors (R13.5), over the whole screen. In the morning they wait closed until the player taps. At
// the end of the day (R13.6) they open by themselves. Then the view goes through to what's behind them: a
// scene marked `behind-doors`, and words marked `door-words`, which fade in last. lib/guildDoors.ts says how
// everything stands at each moment.

type Phase = "closed" | "opening" | "open";

/** The last step is at the bottom, so each one fades over the next. */
const STEPS = Array.from({ length: DOOR_STEPS }, (_, i) => DOOR_STEPS - 1 - i);
const CLOSED = doorsAt(0);
const OPEN = doorsAt(DOORS_OPEN_FOR);

/** The doors with their two fires, at a step. `poseDoors` moves them from there. */
export function DoorPictures({ ref, scene, step }: { ref: RefObject<HTMLDivElement | null>; scene: DoorScene; step: number }) {
  return (
    <div ref={ref} className="scene-doors">
      {STEPS.map((picture) => (
        <Image
          key={picture}
          src={doorSrc(scene, picture)}
          alt=""
          fill
          unoptimized
          loading="eager"
          // Each is drawn whole the moment it shows, so the doors never blink.
          decoding="sync"
          style={{ opacity: stepShows(picture, step) }}
        />
      ))}
      <MovingFire size={DOOR_FIRE} className="door-fire door-fire-left" />
      <MovingFire size={DOOR_FIRE} className="door-fire door-fire-right" later />
    </div>
  );
}

/** Moves the doors to how they stand at a moment of their opening. */
export function poseDoors(doors: HTMLElement, now: ReturnType<typeof doorsAt>): void {
  doors.style.transform = `scale(${now.size})`;
  doors.style.opacity = String(now.doors);
  STEPS.forEach((step, i) => ((doors.children[i] as HTMLElement).style.opacity = String(stepShows(step, now.step))));
}

/** What `behind-doors` and `door-words` follow. */
const following = ({ beyond, words }: typeof OPEN) => ({ "--beyond": beyond, "--door-words": words }) as CSSProperties;

export function GuildDoors(props: {
  scene: DoorScene;
  /** The pictures behind the doors, which have to be there before they open. */
  needs: readonly string[];
  /** The player opened them before, such as on the screen they came from. */
  opened: boolean;
  /** They open without a tap, as soon as the pictures are there. */
  byThemselves?: boolean;
  /** They begin to open. */
  onOpen?: () => void;
  /** Escape, once they're open. */
  onLeave: () => void;
  /** The dialog's title and what it says, by id. They count once the doors are open. */
  labelledBy: string;
  describedBy?: string;
  /** What the keyboard goes to once they're open. */
  focus: RefObject<HTMLElement | null>;
  /** What's behind them, as big as the screen. */
  children: ReactNode;
}) {
  const { scene, opened, focus, byThemselves = false } = props;
  const [phase, setPhase] = useState<Phase>(opened ? "open" : "closed");
  const ready = usePictures([...STEPS.map((step) => doorSrc(scene, step)), fireSrc(DOOR_FIRE), ...props.needs], DOORS_WAIT);
  const dialog = useRef<HTMLDivElement>(null);
  const invitation = useRef<HTMLButtonElement>(null);
  const gate = useRef<HTMLDivElement>(null);
  const beyond = useRef<HTMLDivElement>(null);

  // A screen the player left is kept, hidden. It mustn't count as an open dialog then (song-spot in globals.css).
  useLayoutEffect(() => {
    const shown = dialog.current!;
    shown.setAttribute("aria-modal", "true");
    return () => shown.removeAttribute("aria-modal");
  }, []);

  const open = () => {
    if (phase !== "closed" || ready === "no") return;
    const still = ready === "late" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase(still ? "open" : "opening");
    props.onOpen?.();
  };
  const openNow = useEffectEvent(open);
  useEffect(() => {
    if (byThemselves && ready !== "no") openNow();
  }, [byThemselves, ready]);

  useEffect(() => {
    if (byThemselves ? phase !== "open" : phase === "closed" && ready !== "no") (invitation.current ?? dialog.current)?.focus({ preventScroll: true });
    if (phase === "open") focus.current?.focus({ preventScroll: true });
  }, [phase, ready, focus, byThemselves]);

  useEffect(() => {
    if (phase !== "opening") return;
    let start: number | null = null;
    let frame = requestAnimationFrame(function draw(time) {
      start ??= time;
      if (time - start >= DOORS_OPEN_FOR) return setPhase("open");
      const now = doorsAt(time - start);
      poseDoors(gate.current!, now);
      beyond.current!.style.setProperty("--beyond", String(now.beyond));
      beyond.current!.style.setProperty("--door-words", String(now.words));
      if (invitation.current) invitation.current.style.opacity = String(now.invitation);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  // While they open, the styles come from the frames above, so these stay as they were.
  const pose = phase === "open" ? OPEN : CLOSED;
  const shut = phase !== "open";
  return (
    <div
      ref={dialog}
      role="dialog"
      tabIndex={-1}
      aria-label={shut ? "The guild doors" : undefined}
      aria-labelledby={shut ? undefined : props.labelledBy}
      aria-describedby={shut ? undefined : props.describedBy}
      onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && (phase === "open" ? props.onLeave() : open())}
      className="fixed inset-0 z-50 bg-background outline-none"
    >
      <div className="relative mx-auto h-full max-w-md overflow-hidden scene-size">
        <div ref={beyond} inert={shut} className="h-full" style={following(pose)}>
          {props.children}
        </div>
        {shut && (
          <>
            <DoorPictures ref={gate} scene={scene} step={pose.step} />
            {!byThemselves && (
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
            )}
          </>
        )}
      </div>
    </div>
  );
}
