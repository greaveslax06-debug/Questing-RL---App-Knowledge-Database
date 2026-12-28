"use client";

import { useEffect, useRef, useState } from "react";
import { formatProgress, whatToDo } from "@/lib/format";
import type { ApiError, CharacterResponse, CharacterSheet, FocusView, QuestKind, QuestRarity } from "@/lib/types";
import { COULD_NOT_REACH } from "./OfferCards";
import type { SheetUpdate } from "./SheetScreen";
import { Button, Card, DialogCard, ErrorNotice, Eyebrow, Panel, RarityTag, Tag, cx } from "./ui";

// The daily focus (docs/LEVEL_UNLOCKS.md): up to 3 quests chosen for the day. It's asked as the last
// of the morning's questions, and can be set or changed from the quest log until midnight.

type Choice = { id: string; kind: QuestKind; rarity: QuestRarity; name: string; progress: string };

/** The quests that can be chosen, in the quest log's order, as the sheet describes them. */
function choicesOn(sheet: CharacterSheet, focus: FocusView): Choice[] {
  const standard = sheet.questSlots.flatMap(({ quest: q }): Choice[] =>
    q
      ? [{ id: q.id, kind: "STANDARD", rarity: q.rarity, name: whatToDo(q), progress: formatProgress(q.progress, q.targetAmount, q.unit) }]
      : [],
  );
  const elite = sheet.eliteSlots.flatMap(({ quest: q }): Choice[] => {
    if (!q) return [];
    const [own] = q.objectives;
    return [
      {
        id: q.id,
        kind: "ELITE",
        rarity: q.rarity,
        name: whatToDo({ ...own, targetAmount: own.amount }),
        progress: formatProgress(own.progress, own.needed, own.sessions === null ? own.unit : "SESSIONS"),
      },
    ];
  });
  return [...standard, ...elite].filter((q) => focus.choices.includes(q.id));
}

/** Whether to ask now. The screen keeps it, so its other dialogs can wait for it. */
export function useFocusQuestion(sheet: CharacterSheet | null) {
  /** The day it was put away on, in case that couldn't be saved. */
  const [closedOn, setClosedOn] = useState<string | null>(null);
  return { asking: sheet?.focus?.askNow === true && closedOn !== sheet.gameDate, setClosedOn };
}

/** The choice of today's focus, as the morning's last question or opened from the quest log. */
export function FocusChooser(props: {
  sheet: CharacterSheet;
  focus: FocusView;
  /** Asked in the morning, where it can be skipped. */
  morning: boolean;
  onUpdate: SheetUpdate;
  onClose: () => void;
  /** The quests changed elsewhere: load the sheet again. */
  onGone: () => void;
}) {
  const { focus, morning } = props;
  const choices = choicesOn(props.sheet, focus);
  const [chosen, setChosen] = useState<string[]>(focus.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => card.current?.focus(), []);

  const places = focus.max - focus.finished.length;
  const isFull = chosen.length >= places;
  const toggle = (id: string) => setChosen((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));

  async function save(questIds: string[]) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/focus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questIds }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character, body.events);
        props.onClose();
        return;
      }
      if (body && "error" in body && body.error.code === "QUEST_NOT_FOUND") props.onGone();
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError(COULD_NOT_REACH);
    }
    setSaving(false);
  }
  /** Not saved, a skipped question comes back on the next visit. */
  function putAway() {
    if (morning) void save([]);
    props.onClose();
  }

  return (
    <div onKeyDown={(e) => e.key === "Escape" && !saving && putAway()}>
      <DialogCard ref={card} labelledBy="focus-chooser-title" describedBy="focus-chooser-detail">
        <Eyebrow>Daily focus</Eyebrow>
        <h2 id="focus-chooser-title" className="font-display text-2xl font-bold">
          What matters most today?
        </h2>
        <p id="focus-chooser-detail" className="text-sm opacity-85">
          {focus.finished.length === 0
            ? `Choose up to ${focus.max} quests to keep in sight.`
            : `You've already finished ${focus.finished.length}. Choose up to ${places} more.`}
        </p>
        <ul className="flex w-full flex-col gap-2 text-left">
          {choices.map((q) => {
            const isChosen = chosen.includes(q.id);
            return (
              <li key={q.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isChosen}
                  disabled={saving || (!isChosen && isFull)}
                  onClick={() => toggle(q.id)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-lg border-2 px-3 py-2 text-left disabled:opacity-50",
                    isChosen ? "border-accent bg-accent/10" : "border-current/20",
                  )}
                >
                  <span aria-hidden="true" className={cx("text-xl", !isChosen && "opacity-30 grayscale")}>
                    🎯
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{q.name}</span>
                    <span className="text-xs opacity-75">{q.progress}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    {q.kind === "ELITE" && <Tag>Elite</Tag>}
                    {q.rarity !== "COMMON" && <RarityTag rarity={q.rarity} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <Button
          size="lg"
          className="mt-2 w-full"
          disabled={saving || (chosen.length === 0 && (morning || focus.active.length === 0))}
          onClick={() => void save(chosen)}
        >
          {saving ? "Setting your course…" : chosen.length === 0 && !morning ? "Clear today's focus" : "Set today's focus"}
        </Button>
        <Button size="lg" variant="secondary" className="w-full" disabled={saving} onClick={putAway}>
          {morning ? "Not today" : "Cancel"}
        </Button>
        <ErrorNotice>{error}</ErrorNotice>
      </DialogCard>
    </div>
  );
}

/** The top of the quest log: today's focus, its finished quests, and the way to choose or change it. */
export function FocusHeader(props: { sheet: CharacterSheet; focus: FocusView; onUpdate: SheetUpdate; onGone: () => void }) {
  const { focus } = props;
  const [choosing, setChoosing] = useState(false);
  const isSet = focus.active.length + focus.finished.length > 0;
  const canChoose = focus.choices.length > 0 && focus.finished.length < focus.max;
  if (!isSet && !canChoose) return null;
  const chooser = choosing && (
    <FocusChooser {...props} morning={false} onClose={() => setChoosing(false)} />
  );
  if (!isSet) {
    return (
      <Panel className="flex flex-col gap-2">
        <p className="text-sm opacity-80">Choose up to {focus.max} quests to keep at the top of your log until midnight.</p>
        <Button variant="secondary" onClick={() => setChoosing(true)}>
          <span aria-hidden="true">🎯 </span>Choose today&apos;s focus
        </Button>
        {chooser}
      </Panel>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">
          <span aria-hidden="true">🎯 </span>Today&apos;s focus
        </h2>
        {canChoose && (
          <Button variant="link" className="text-sm" onClick={() => setChoosing(true)} aria-label="Change today's focus">
            Change
          </Button>
        )}
      </div>
      {focus.finished.length > 0 && (
        <ul className="flex flex-col gap-2">
          {focus.finished.map((q) => (
            <Card as="li" key={q.id} padding="sm" rarity={q.rarity} className="flex items-center justify-between gap-3">
              <span className="font-semibold">{q.activityName}</span>
              <span className="shrink-0 text-sm font-semibold text-accent">
                <span aria-hidden="true">✓ </span>Done
              </span>
            </Card>
          ))}
        </ul>
      )}
      {chooser}
    </div>
  );
}
