"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { formatProgress, whatToDo } from "@/lib/format";
import type { ApiError, CharacterResponse, CharacterSheet, FocusView, QuestKind, QuestRarity } from "@/lib/types";
import { COULD_NOT_REACH } from "./OfferCards";
import type { SheetUpdate } from "./SheetScreen";
import { QuestGroup } from "./QuestGroup";
import { useFirstTime } from "./useFirstTime";
import {
  Button,
  DialogCard,
  ErrorNotice,
  Eyebrow,
  RARITY_TEXT,
  RarityTag,
  RowButton,
  Tag,
  ActivityIcon,
  GameIcon,
  cx,
} from "./ui";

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
  return [...elite, ...standard].filter((q) => focus.choices.includes(q.id));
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
    <div className="contents" onKeyDown={(e) => e.key === "Escape" && !saving && putAway()}>
      <DialogCard ref={card} labelledBy="focus-chooser-title" describedBy="focus-chooser-detail">
        <Eyebrow>Daily focus</Eyebrow>
        <h2 id="focus-chooser-title" className="font-display text-2xl font-bold">
          What matters most today?
        </h2>
        <p id="focus-chooser-detail" className="text-sm text-quiet">
          {focus.finished.length === 0
            ? `Choose up to ${focus.max}.`
            : `${focus.finished.length} done. Choose up to ${places} more.`}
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
                    "flex w-full items-center gap-3 rounded-lg border-2 px-3 py-2 text-left disabled:opacity-60",
                    isChosen ? "border-accent chosen" : "border-frame-inner bg-row",
                  )}
                >
                  <GameIcon name="target" className={cx("size-6", isChosen ? "text-accent" : "text-quiet")} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{q.name}</span>
                    <span className="text-xs text-quiet">{q.progress}</span>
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

function HowFocusWorks({ max }: { max: number }) {
  const inFull = useFirstTime("daily-focus");
  return <span className="text-sm text-quiet">{inFull ? `Keep up to ${max} quests here until midnight` : `Up to ${max} quests`}</span>;
}

/**
 * The first group in the quest log: today's focus, with its finished quests marked, and the way to
 * choose or change it. `children` are the rows of the quests still under way.
 */
export function FocusGroup(props: {
  sheet: CharacterSheet;
  focus: FocusView;
  onUpdate: SheetUpdate;
  onGone: () => void;
  children: ReactNode;
}) {
  const { focus } = props;
  const [choosing, setChoosing] = useState(false);
  const isSet = focus.active.length + focus.finished.length > 0;
  const canChoose = focus.choices.length > 0 && focus.finished.length < focus.max;
  if (!isSet && !canChoose) return null;
  return (
    <>
      <QuestGroup
        title="Today's focus"
        action={
          isSet &&
          canChoose && (
            <Button variant="link" onClick={() => setChoosing(true)} aria-label="Change today's focus">
              Change
            </Button>
          )
        }
      >
        {props.children}
        {focus.finished.map((q) => (
          <li key={q.id} className="flex min-h-touch items-center gap-3 rounded-md border-2 border-transparent bg-row px-3 py-2">
            <ActivityIcon art={q.art} />
            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
              <span className={cx("min-w-0 text-lg font-medium leading-snug", q.rarity !== "COMMON" && RARITY_TEXT[q.rarity])}>
                {q.activityName}
              </span>
              {q.rarity !== "COMMON" && <RarityTag rarity={q.rarity} />}
            </span>
            <span className="shrink-0 font-semibold text-good">Complete</span>
          </li>
        ))}
        {!isSet && (
          <li>
            <RowButton onClick={() => setChoosing(true)}>
              <span className="flex flex-col">
                <span className="text-lg font-medium leading-snug">Choose today&apos;s focus</span>
                <HowFocusWorks max={focus.max} />
              </span>
            </RowButton>
          </li>
        )}
      </QuestGroup>
      {choosing && (
        <FocusChooser
          sheet={props.sheet}
          focus={focus}
          onUpdate={props.onUpdate}
          onGone={props.onGone}
          morning={false}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}
