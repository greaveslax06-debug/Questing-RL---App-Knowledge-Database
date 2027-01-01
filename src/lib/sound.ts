import type { GameEvent, LogView } from "./types";

// Which sound plays when (R12.4 of docs/IMPLEMENTATION_SPEC.md). soundPlayer.ts plays them. The files
// in public/sounds are copies of round-12-sounds, whose README lists where each one came from. They're
// balanced against each other already, so every one plays at full volume.

/** What the player can turn on and off in Settings. */
export type SoundKind = "music" | "background" | "effects" | "page";

/** Everything this device remembers as on or off: the sounds, and whether pages turn (R13.4). */
export type SwitchKind = SoundKind | "turn";

export type BackgroundName = "outdoors-day" | "outdoors-night" | "library";
export type EffectName = "quest-complete" | "level-up" | "achievement" | "bar-fill";
export type DoorsName = "doors-morning" | "doors-evening";
export type SoundName = "Dawns_Edge_faded" | "page-turn" | DoorsName | BackgroundName | EffectName;

export const SONG = "Dawns_Edge_faded" satisfies SoundName;
/** The turning page's, from round-13-art/page-turn. */
export const PAGE = "page-turn" satisfies SoundName;
/** The guild doors opening, from round-13-art/sounds. The doors land 2 seconds in, and the evening's have a hearth in them. */
export const DOORS = { morning: "doors-morning", evening: "doors-evening" } as const satisfies Record<string, DoorsName>;
export const EFFECTS = ["quest-complete", "level-up", "achievement", "bar-fill"] as const satisfies readonly EffectName[];
export const BACKGROUNDS = ["outdoors-day", "outdoors-night", "library"] as const satisfies readonly BackgroundName[];

export const soundFile = (name: SoundName) => `/sounds/${name}.mp3`;

/** Seconds. The half second at each end of a background overlaps, so the join can't be heard. */
export const BACKGROUND_LOOP = { start: 0.5, end: 120.5 } as const;

/** Seconds a sound takes to come in or go out. */
export const FADES = { background: 0.5, song: 0.5, effect: 0.3 } as const;

/** An effect that took longer than this to load, in milliseconds, has missed its moment. */
export const EFFECT_TOO_LATE = 1000;

/** The same for the page's sound, which is over with its turn. */
export const PAGE_TOO_LATE = 200;

/** And for the doors', whose knock has to come as they land. */
export const DOORS_TOO_LATE = 300;

/** Night outdoors, in hours of the player's day: from 7:00 PM to 5:00 AM. */
const NIGHT = { from: 19, to: 5 } as const;

export function isNight(hour: number): boolean {
  return hour >= NIGHT.from || hour < NIGHT.to;
}

/** Each screen with a background sound. The rest are quiet, such as the log and Settings. */
const PLACES: Record<string, "outdoors" | "library"> = {
  "/": "outdoors",
  "/end-day": "outdoors",
  "/codex": "outdoors",
  "/quests": "library",
  "/create-quest": "library",
};

/** The background for a screen at an hour of the player's day, or null for a quiet one. */
export function backgroundFor(path: string, hour: number): BackgroundName | null {
  const place = PLACES[path];
  if (place !== "outdoors") return place ?? null;
  return isNight(hour) ? "outdoors-night" : "outdoors-day";
}

/** The sound of a moment, for the three big ones. The rest are silent. */
export function momentSound(type: GameEvent["type"]): EffectName | null {
  switch (type) {
    case "QUEST_COMPLETED":
      return "quest-complete";
    case "LEVEL_UP":
      return "level-up";
    case "ACHIEVEMENT_UNLOCKED":
    case "ACHIEVEMENTS_BACKFILLED":
      return "achievement";
    default:
      return null;
  }
}

/** The soft sound of a new log whose bar fills, unless something bigger that came with it has its own. */
export function logSound(log: Pick<LogView, "attribute"> | null, events: readonly Pick<GameEvent, "type">[]): EffectName | null {
  if (!log?.attribute || log.attribute.newInLevel <= 0) return null;
  return events.some((e) => momentSound(e.type) !== null) ? null : "bar-fill";
}

type Memory = Pick<Storage, "getItem" | "setItem">;

const key = (kind: SwitchKind) => (kind === "turn" ? "questing-rl:turn-pages" : `questing-rl:sound:${kind}`);

/**
 * The switches in Settings, all on until the player changes them. Only this device remembers them. `memory`
 * throws or is null where a browser keeps nothing, and a change then lasts until the app closes.
 */
export function soundSwitches(memory: () => Memory | null) {
  const changed = new Map<SwitchKind, boolean>();
  const listeners = new Set<() => void>();
  return {
    isOn(kind: SwitchKind): boolean {
      const now = changed.get(kind);
      if (now !== undefined) return now;
      try {
        return memory()?.getItem(key(kind)) !== "off";
      } catch {
        return true;
      }
    },
    set(kind: SwitchKind, on: boolean): void {
      changed.set(kind, on);
      try {
        memory()?.setItem(key(kind), on ? "on" : "off");
      } catch {
        // The browser keeps nothing, so it's remembered until the app closes.
      }
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
