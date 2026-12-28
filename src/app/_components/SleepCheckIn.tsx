"use client";

import { useEffect, useRef, useState } from "react";
import { SLEEP_RATINGS, SLEEP_RATING_LABELS, type SleepRating } from "@/lib/sleep";
import { streakLength } from "@/lib/streaks";
import type { ApiError, CharacterResponse, CharacterSheet, GameEvent, SleepCheckInView } from "@/lib/types";
import type { SheetUpdate } from "./SheetScreen";
import { ErrorNotice, MomentDialog, Panel, ToggleButton, InlineIcon, type MomentContent } from "./ui";

// The morning sleep check-in (docs/SLEEP_SYSTEM.md): a one-tap rating. It's asked once on
// opening the app, under the player's streaks, and stays on the Character tab until midnight.

async function send(body: { rating: SleepRating } | { skip: true }): Promise<CharacterResponse> {
  const res = await fetch("/api/sleep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(((await res.json().catch(() => null)) as ApiError | null)?.error.message);
  return (await res.json()) as CharacterResponse;
}

function useCheckIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(rating: SleepRating): Promise<CharacterResponse | null> {
    if (busy) return null;
    setBusy(true);
    setError(null);
    try {
      return await send({ rating });
    } catch (e) {
      setError((e instanceof Error && e.message) || "Your check-in wasn't saved. Try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function Ratings(props: { rating: SleepRating | null; busy: boolean; onPick: (rating: SleepRating) => void }) {
  return (
    <div role="group" aria-label="How you slept" className="grid w-full grid-cols-2 gap-2">
      {SLEEP_RATINGS.map((rating) => (
        <ToggleButton
          key={rating}
          selected={props.rating === rating}
          disabled={props.busy}
          onClick={() => props.onPick(rating)}
        >
          {SLEEP_RATING_LABELS[rating]}
        </ToggleButton>
      ))}
    </div>
  );
}

const ROUGH_NIGHT = "Rough nights happen to every adventurer. Go gently today.";

/** The check-in on the Character tab, where it can be made or changed until midnight. */
export function SleepCard({ checkIn, onUpdate }: { checkIn: SleepCheckInView; onUpdate: SheetUpdate }) {
  const { busy, error, run } = useCheckIn();
  async function pick(rating: SleepRating) {
    const saved = await run(rating);
    if (saved) onUpdate(saved.character, saved.events);
  }
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">
        <InlineIcon name="moon" />
        How did you sleep last night?
      </h2>
      <Ratings rating={checkIn.rating} busy={busy} onPick={(rating) => void pick(rating)} />
      <p role="status" className="text-sm text-quiet">
        {checkIn.rating === null
          ? "One tap is all it takes, any time before midnight."
          : `${checkIn.does ? `Well Rested: ${checkIn.does}.` : ROUGH_NIGHT} Change it any time before midnight, and it counts from your next deed.`}
      </p>
      {error && <ErrorNotice>{error}</ErrorNotice>}
    </Panel>
  );
}

function streakMoment(sheet: CharacterSheet): MomentContent {
  const { count, unit, message, todayMarked } = sheet.streak;
  return {
    icon: count > 0 ? "flame" : "sunrise",
    eyebrow: "A new day",
    title: count > 0 ? `Streak: ${streakLength(count, unit)}` : "The dawn is yours",
    lines: [
      ...(message ? [message] : []),
      ...sheet.namedStreaks.filter((s) => s.count > 0).map((s) => `${s.name} ${streakLength(s.count, s.unit)}`),
      todayMarked ? "Today counts toward your streak." : "Log any activity today to keep your story going.",
    ],
  };
}

/** Where the morning question stands. The screen keeps it, so its other dialogs can wait for it. */
export function useMorningCheckIn(sheet: CharacterSheet | null) {
  const [result, setResult] = useState<{ checkIn: SleepCheckInView; events: GameEvent[] } | null>(null);
  /** The day it was put away on, in case that couldn't be saved. */
  const [closedOn, setClosedOn] = useState<string | null>(null);
  const asking = sheet?.sleepCheckIn?.askNow === true && closedOn !== sheet.gameDate;
  return { asking, result, setResult, setClosedOn, open: asking || Boolean(result?.checkIn.rating) };
}

/** The day's first visit: the player's streaks, then the check-in, then what it gave. */
export function MorningCheckIn(props: {
  sheet: CharacterSheet;
  morning: ReturnType<typeof useMorningCheckIn>;
  onUpdate: SheetUpdate;
}) {
  const { sheet, onUpdate } = props;
  const { asking, result, setResult, setClosedOn } = props.morning;
  const { busy, error, run } = useCheckIn();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking || result) button.current?.focus();
  }, [asking, result]);

  async function pick(rating: SleepRating) {
    const saved = await run(rating);
    if (!saved) return;
    // Any moments it brought wait until the player moves on.
    if (saved.character.sleepCheckIn) setResult({ checkIn: saved.character.sleepCheckIn, events: saved.events });
    onUpdate(saved.character);
  }
  async function skip() {
    setClosedOn(sheet.gameDate);
    try {
      onUpdate((await send({ skip: true })).character);
    } catch {
      // Not saved, so it's asked again on the next visit.
    }
  }

  if (result?.checkIn.rating) {
    const { rating, does } = result.checkIn;
    return (
      <MomentDialog
        moment={{
          icon: does ? "star" : "moon",
          eyebrow: "Last night",
          title: does ? "Well Rested" : SLEEP_RATING_LABELS[rating],
          lines: [does ? `${does} until midnight.` : ROUGH_NIGHT],
        }}
        momentKey="slept"
        actionLabel="Onward"
        onAction={() => {
          setResult(null);
          onUpdate(sheet, result.events);
        }}
        buttonRef={button}
      />
    );
  }
  if (!asking) return null;
  return (
    <MomentDialog
      moment={streakMoment(sheet)}
      momentKey="morning"
      actionLabel="Not now"
      actionVariant="secondary"
      onAction={() => void skip()}
      buttonRef={button}
    >
      <div className="flex w-full flex-col gap-3 border-t border-frame-inner pt-4">
        <p className="text-xl font-semibold">How did you sleep last night?</p>
        <Ratings rating={null} busy={busy} onPick={(rating) => void pick(rating)} />
        {error && <ErrorNotice>{error}</ErrorNotice>}
      </div>
    </MomentDialog>
  );
}
