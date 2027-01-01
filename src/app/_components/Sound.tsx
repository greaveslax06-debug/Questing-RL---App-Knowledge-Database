"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { backgroundFor, type SwitchKind } from "@/lib/sound";
import { useGameState } from "./GameState";
import { sounds, switches } from "./sounds";
import { Card, InlineIcon, Switch } from "./ui";

// Music and sound (R12.4): the background of each screen, the button that ends the opening song, and
// the switches in Settings. lib/sound.ts says what plays when.

/** How often to look whether night has fallen, in milliseconds. */
const CLOCK_CHECK = 30_000;

/** Placed once around every screen. It shows only the button that stops the song, while there's one. */
export function SoundStage() {
  const pathname = usePathname();
  const { inGame } = useGameState();
  // "/" is also the sign-in screen, which is quiet.
  const path = pathname === "/" && !inGame ? null : pathname;

  useEffect(() => {
    // Before the screen's own handlers, so the tap that begins the day can start the song.
    const tapped = (e: Event) => {
      // Browsers don't count Escape as the player doing something.
      if (!(e instanceof KeyboardEvent && e.key === "Escape")) sounds.tapped();
    };
    const seen = () => sounds.setAway(document.visibilityState === "hidden");
    window.addEventListener("click", tapped, true);
    window.addEventListener("keydown", tapped, true);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener("click", tapped, true);
      window.removeEventListener("keydown", tapped, true);
      document.removeEventListener("visibilitychange", seen);
    };
  }, []);

  useEffect(() => {
    const place = () => sounds.setPlace(path === null ? null : backgroundFor(path, new Date().getHours()));
    place();
    const clock = setInterval(place, CLOCK_CHECK);
    return () => clearInterval(clock);
  }, [path]);

  const songPlaying = useSyncExternalStore(sounds.subscribe, sounds.songPlaying, () => false);
  if (!songPlaying) return null;
  return (
    <>
      {/* Holds the button's height at the end of the page, so it never covers content. */}
      <div aria-hidden="true" className="h-song-spot shrink-0" />
      <div className="pointer-events-none fixed inset-x-0 z-60 mx-auto flex max-w-md px-4 song-spot">
        <button
          type="button"
          onClick={() => sounds.stopSong()}
          className="pointer-events-auto min-h-touch rounded-full border border-frame bg-surface px-4 font-semibold text-accent transition hover:brightness-125 motion-safe:animate-fade-in"
        >
          <InlineIcon name="note" />
          Stop the song
        </button>
      </div>
    </>
  );
}

const SOUNDS: { kind: SwitchKind; label: string }[] = [
  { kind: "music", label: "Music" },
  { kind: "background", label: "Background sound" },
  { kind: "effects", label: "Sound effects" },
];

const PAGES: typeof SOUNDS = [
  { kind: "turn", label: "Turn pages" },
  { kind: "page", label: "Page sound" },
];

/** Settings: a switch for each kind of sound, and for the turning pages (R13.4). This device remembers them. */
export function SoundSettings() {
  return (
    <>
      <Switches title="Sound" kinds={SOUNDS} />
      <Switches title="Pages" kinds={PAGES} />
    </>
  );
}

function Switches({ title, kinds }: { title: string; kinds: typeof SOUNDS }) {
  return (
    <Card className="flex flex-col gap-1">
      <h2 className="text-xl font-semibold">{title}</h2>
      {kinds.map((props) => (
        <DeviceSwitch key={props.kind} {...props} />
      ))}
    </Card>
  );
}

function DeviceSwitch({ kind, label }: { kind: SwitchKind; label: string }) {
  const on = useSyncExternalStore(switches.subscribe, () => switches.isOn(kind), () => true);
  return (
    <Switch
      label={label}
      on={on}
      onChange={(next) => {
        switches.set(kind, next);
        sounds.switched();
      }}
    />
  );
}
