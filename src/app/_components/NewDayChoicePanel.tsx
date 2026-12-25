"use client";

import { useState } from "react";
import { formatAmount, formatGameDate, nameBesideAmount } from "@/lib/format";
import type { ApiError, CharacterResponse, CharacterSheet, NewDayChoiceView } from "@/lib/types";
import { Button, Card, ErrorNotice, Eyebrow, Panel, ToggleButton } from "./ui";
import { XpReward } from "./XpReward";

/** The new-day choice: keep or swap each unfinished quest, once per game day. */
export function NewDayChoicePanel(props: {
  choice: NewDayChoiceView;
  onDone: (sheet: CharacterSheet) => void;
  /** The choice isn't waiting any more: it was answered elsewhere, or midnight passed. */
  onGone: () => void;
}) {
  const [swaps, setSwaps] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const single = props.choice.quests.length === 1;

  function toggle(id: string, swap: boolean) {
    const next = new Set(swaps);
    if (swap) next.add(id);
    else next.delete(id);
    setSwaps(next);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/quests/new-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          choices: props.choice.quests.map((q) => ({ questId: q.id, choice: swaps.has(q.id) ? "SWAP" : "KEEP" })),
        }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onDone(body.character);
        return;
      }
      if (body && "error" in body && body.error.code === "NO_CHOICE_WAITING") {
        props.onGone();
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <Panel as="section" tone="accent" aria-labelledby="new-day-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Eyebrow>{formatGameDate(props.choice.gameDate)}</Eyebrow>
        <h2 id="new-day-title" className="text-lg font-semibold">A new day dawns</h2>
        <p className="text-sm opacity-80">
          {single
            ? "Your quest is still waiting. Keep it, or swap it for a fresh set of cards. Today is the only time to swap it."
            : "Your quests are still waiting. Keep each one, or swap it for a fresh set of cards. Today is the only time to swap them."}
        </p>
      </div>
      {props.choice.quests.map((q) => (
        <Card as="fieldset" flat key={q.id} className="flex flex-col gap-2">
          <legend className="sr-only">{q.activityName}</legend>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{nameBesideAmount(q.activityName, q.unit)}</span>
            <XpReward xp={q.xpReward} />
          </div>
          <p className="text-sm opacity-80">
            {formatAmount(q.progress, q.unit)} of {formatAmount(q.targetAmount, q.unit)} so far
          </p>
          <div className="grid grid-cols-2 gap-2">
            <ToggleButton selected={!swaps.has(q.id)} onClick={() => toggle(q.id, false)}>
              Keep
            </ToggleButton>
            <ToggleButton selected={swaps.has(q.id)} onClick={() => toggle(q.id, true)}>
              Swap
            </ToggleButton>
          </div>
          {swaps.has(q.id) && q.progress > 0 && (
            <p className="text-xs opacity-70">Swapping lets this quest go, along with its progress.</p>
          )}
        </Card>
      ))}
      <ErrorNotice>{error}</ErrorNotice>
      <Button size="lg" onClick={submit} disabled={saving}>
        {saving ? "Setting out…" : "Begin the day"}
      </Button>
    </Panel>
  );
}
