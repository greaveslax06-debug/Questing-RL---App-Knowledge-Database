"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { TIME_ZONE_HEADER } from "@/lib/character";
import type { ApiError, CharacterResponse, CharacterSheet, GameEvent } from "@/lib/types";
import { detectTimeZone } from "./DayFields";
import { sounds } from "./sounds";

// What the signed-in screens share: the latest character sheet, so moving between the tabs
// shows it at once while a fresh one loads, and whether the player is in the game, which
// shows the tab bar. It only holds what the API returned; it works nothing out.

type GameState = {
  /** True once a signed-in page has opened, false on the sign-in screen. */
  inGame: boolean;
  setInGame: (inGame: boolean) => void;
  sheet: CharacterSheet | null;
  /** Shows the sheet an action returned. */
  updateSheet: (sheet: CharacterSheet) => void;
  /** Shows a loaded sheet, unless an action changed it after the load began. */
  applyLoad: (sheet: CharacterSheet, startedAt: number) => void;
  /** Call as a load begins, and hand the result to `applyLoad`. */
  startLoad: () => number;
  /**
   * Moments waiting to be shown on a screen drawn from the sheet. The server sends each one once,
   * so they stay here while the question about yesterday comes first, even if the player leaves
   * to log something.
   */
  events: GameEvent[];
  addEvents: (events: readonly GameEvent[]) => void;
  clearEvents: () => void;
  /** The levels of the recaps closed here, which don't open by themselves again. */
  closedRecaps: ReadonlySet<number>;
  closeRecap: (level: number) => void;
  /** The game dates a journey began and ended on here, before the doors. It stays up in between. */
  journeyOn: string | null;
  beginJourney: (gameDate: string) => void;
  journeyOverOn: string | null;
  endJourney: (gameDate: string) => void;
  /** The game date the guild doors were opened on here. The login screen stays up until the day is begun. */
  enteredOn: string | null;
  openDoors: (gameDate: string) => void;
  /** The game date the day was begun on from the login screen here, which doesn't come up again for it. */
  begunOn: string | null;
  beginDay: (gameDate: string) => void;
};

const GameStateContext = createContext<GameState | null>(null);

export function GameStateProvider({ children }: { children: ReactNode }) {
  const [inGame, setInGameFlag] = useState(false);
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [closedRecaps, setClosedRecaps] = useState<ReadonlySet<number>>(new Set());
  const [journeyOn, setJourneyOn] = useState<string | null>(null);
  const [journeyOverOn, setJourneyOverOn] = useState<string | null>(null);
  const [enteredOn, setEnteredOn] = useState<string | null>(null);
  const [begunOn, setBegunOn] = useState<string | null>(null);
  const changes = useRef(0);

  const setInGame = useCallback((next: boolean) => {
    setInGameFlag(next);
    if (!next) {
      setSheet(null);
      setEvents([]);
      setClosedRecaps(new Set());
      setJourneyOn(null);
      setJourneyOverOn(null);
      setEnteredOn(null);
      setBegunOn(null);
    }
  }, []);
  const addEvents = useCallback((brought: readonly GameEvent[]) => {
    if (brought.length > 0) setEvents((waiting) => [...waiting, ...brought]);
  }, []);
  const clearEvents = useCallback(() => setEvents([]), []);
  const closeRecap = useCallback((level: number) => {
    setClosedRecaps((closed) => new Set([...closed, level]));
    // If this isn't saved, the recap opens again on the next visit.
    fetch("/api/recaps", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ level }),
    }).catch(() => undefined);
  }, []);
  const beginJourney = useCallback((gameDate: string) => {
    setJourneyOn(gameDate);
    // If this isn't saved, it plays again on the next visit, until the doors have been opened.
    fetch("/api/day/journey", { method: "POST" }).catch(() => undefined);
  }, []);
  const endJourney = useCallback((gameDate: string) => setJourneyOverOn(gameDate), []);
  const openDoors = useCallback((gameDate: string) => {
    setEnteredOn(gameDate);
    // If this isn't saved, the doors come up again on the next visit.
    fetch("/api/day/begin", { method: "POST" }).catch(() => undefined);
  }, []);
  const beginDay = useCallback((gameDate: string) => setBegunOn(gameDate), []);
  const updateSheet = useCallback((next: CharacterSheet) => {
    changes.current += 1;
    setSheet(next);
  }, []);
  const startLoad = useCallback(() => changes.current, []);
  const applyLoad = useCallback((next: CharacterSheet, startedAt: number) => {
    if (changes.current === startedAt) setSheet(next);
  }, []);

  const value = useMemo(
    () => ({ inGame, setInGame, sheet, updateSheet, applyLoad, startLoad, events, addEvents, clearEvents, closedRecaps, closeRecap, journeyOn, beginJourney, journeyOverOn, endJourney, enteredOn, openDoors, begunOn, beginDay }),
    [inGame, setInGame, sheet, updateSheet, applyLoad, startLoad, events, addEvents, clearEvents, closedRecaps, closeRecap, journeyOn, beginJourney, journeyOverOn, endJourney, enteredOn, openDoors, begunOn, beginDay],
  );
  return <GameStateContext value={value}>{children}</GameStateContext>;
}

export function useGameState(): GameState {
  const state = useContext(GameStateContext);
  if (!state) throw new Error("useGameState needs a GameStateProvider above it");
  return state;
}

/** Placed on "/", which is both the sign-in screen and the character sheet, to say which it is. */
export function InGame({ value }: { value: boolean }) {
  const { setInGame } = useGameState();
  useEffect(() => {
    setInGame(value);
    // Signing out ends the opening song too.
    if (!value) sounds.stopSong();
  }, [setInGame, value]);
  return null;
}

/**
 * The character sheet, loaded afresh each time a screen that uses it is opened, with the
 * events that load brought.
 */
export function useCharacterSheet() {
  const router = useRouter();
  const { sheet, updateSheet, applyLoad, startLoad, events, addEvents, clearEvents } = useGameState();
  const [error, setError] = useState<string | null>(null);
  /** Shows the sheet an action returned, and any moments it brought. */
  const applyAction = useCallback(
    (next: CharacterSheet, brought: GameEvent[] = []) => {
      updateSheet(next);
      addEvents(brought);
    },
    [updateSheet, addEvents],
  );
  /** Set when this load moved the character to the device's time zone. */
  const [newTimeZone, setNewTimeZone] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);
  const reload = useCallback(() => setLoads((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const startedAt = startLoad();
      try {
        // The device's time zone goes along: the server saves it when it has changed.
        const timeZone = detectTimeZone();
        const res = await fetch("/api/character", {
          cache: "no-store",
          headers: timeZone ? { [TIME_ZONE_HEADER]: timeZone } : undefined,
        });
        if (res.status === 404) {
          router.replace("/create");
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as ApiError | null;
          throw new Error(body?.error.message);
        }
        const body = (await res.json()) as CharacterResponse;
        // Only the request that judged the streak's days or saved a new time zone carries
        // those events, and it may be one this effect has since replaced (React runs it
        // twice in development), so its events are kept even then.
        addEvents(body.events);
        const moved = body.events.find((e) => e.type === "TIME_ZONE_CHANGED");
        if (moved) setNewTimeZone(moved.timeZone);
        if (!cancelled) {
          setError(null);
          applyLoad(body.character, startedAt);
        }
      } catch (e) {
        if (!cancelled) {
          setError((e instanceof Error && e.message) || "Your character sheet didn't load. Refresh to try again.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, loads, applyLoad, startLoad, addEvents]);

  return { sheet, updateSheet: applyAction, reload, error, events, clearEvents, newTimeZone };
}
