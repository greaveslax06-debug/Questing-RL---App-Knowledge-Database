"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatAmount,
  formatGameDate,
  formatProgress,
  formatQuestsCompleted,
  nameBesideAmount,
} from "@/lib/format";
import { createQuestHref } from "@/lib/quests";
import { turnInHref } from "@/lib/turnIn";
import type {
  ActiveQuestView,
  ApiError,
  CharacterResponse,
  CharacterSheet,
  CompletedQuestView,
  CreatedOfferView,
  QuestOfferView,
  QuestSlotView,
} from "@/lib/types";
import { COULD_NOT_REACH, MentorLine, OfferCards } from "./OfferCards";
import { SheetScreen } from "./SheetScreen";
import { XpReward } from "./XpReward";
import {
  Button,
  Card,
  ErrorNotice,
  Eyebrow,
  Notice,
  Panel,
  ProgressBar,
  SafetyNote,
  Tag,
  buttonClass,
} from "./ui";

// The quest log: a panel for each quest slot, with its active quest or the cards to choose
// from, then the completed quests. Renders what the API returns; it works nothing out.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh. */
export function QuestLogScreen() {
  return <QuestLogVisit key={useRouter().bfcacheId} />;
}

function QuestLogVisit() {
  return (
    <SheetScreen loading="Unrolling your quest log…" newDayChoice questGuide>
      {(sheet, onUpdate, reload) => <QuestLog sheet={sheet} onUpdate={onUpdate} reload={reload} />}
    </SheetScreen>
  );
}

function QuestLog(props: { sheet: CharacterSheet; onUpdate: (sheet: CharacterSheet) => void; reload: () => void }) {
  const { sheet, onUpdate } = props;
  /** The slot filled last on this visit. */
  const [accepted, setAccepted] = useState<number | null>(null);

  // The cards make way for one quest, so bring its panel back into view.
  useEffect(() => {
    if (accepted !== null) document.getElementById(slotHeadingId(accepted))?.focus();
  }, [accepted]);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Quest log</h1>
        <p className="text-sm opacity-70">{formatQuestsCompleted(sheet.questsCompleted)}</p>
      </header>

      {sheet.freshQuestsDue && <FreshQuestsPanel gameDate={sheet.gameDate} onUpdate={onUpdate} onGone={props.reload} />}

      {sheet.questSlots.map((slot) => (
        <QuestSlot
          key={slot.slotIndex}
          slot={slot}
          sheet={sheet}
          justAccepted={accepted === slot.slotIndex}
          onUpdate={onUpdate}
          onAccepted={() => setAccepted(slot.slotIndex)}
        />
      ))}
      <CompletedQuests quests={sheet.completedQuests} total={sheet.questsCompleted} />
    </div>
  );
}

/** "Want fresh quests for today?", once per game day. Everything else works while it waits. */
function FreshQuestsPanel(props: {
  gameDate: string;
  onUpdate: (sheet: CharacterSheet) => void;
  /** The question isn't waiting any more: it was answered elsewhere. */
  onGone: () => void;
}) {
  const [saving, setSaving] = useState<"YES" | "NO" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function answer(choice: "YES" | "NO") {
    setSaving(choice);
    setError(null);
    try {
      const res = await fetch("/api/quests/fresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: choice }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character);
        return;
      }
      if (body && "error" in body && body.error.code === "NO_QUESTION_WAITING") {
        props.onGone();
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError(COULD_NOT_REACH);
    }
    setSaving(null);
  }

  return (
    <Panel as="section" tone="accent" padding="lg" aria-labelledby="fresh-quests-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Eyebrow>{formatGameDate(props.gameDate)}</Eyebrow>
        <h2 id="fresh-quests-title" className="text-lg font-semibold">
          Want fresh quests for today?
        </h2>
        <p className="text-sm opacity-80">
          Some of your cards are from an earlier day. Trade them for new ones, or keep them. Quests you&apos;ve accepted
          stay either way.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => answer("YES")} disabled={saving !== null}>
          {saving === "YES" ? "Dealing…" : "Yes, new cards"}
        </Button>
        <Button variant="secondary" onClick={() => answer("NO")} disabled={saving !== null}>
          {saving === "NO" ? "Keeping…" : "No, keep these"}
        </Button>
      </div>
      <ErrorNotice>{error}</ErrorNotice>
    </Panel>
  );
}

const slotHeadingId = (slotIndex: number) => `quest-slot-${slotIndex}`;

/** One quest slot's panel: its active quest, or the cards to choose from. */
function QuestSlot(props: {
  slot: QuestSlotView;
  sheet: CharacterSheet;
  justAccepted: boolean;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  const { slot, sheet } = props;
  const created = sheet.createdOffers.filter((o) => o.slotIndex === slot.slotIndex);
  const headingId = slotHeadingId(slot.slotIndex);
  if (slot.quest) {
    return <ActiveQuest quest={slot.quest} headingId={headingId} justAccepted={props.justAccepted} />;
  }
  if (slot.offer) {
    return (
      <QuestOffer
        key={slot.offer.id}
        offer={slot.offer}
        created={created}
        sheet={sheet}
        headingId={headingId}
        onUpdate={props.onUpdate}
        onAccepted={props.onAccepted}
      />
    );
  }
  return (
    <Panel as="section" aria-labelledby={headingId} className="flex flex-col gap-1">
      <h2 id={headingId} className="text-lg font-semibold">
        Resting quest slot
      </h2>
      <p className="text-sm opacity-70">
        You&apos;ve done so much today that no new quests are left to offer. Fresh ones arrive with the new day.
      </p>
      <CreatedOffers offers={created} />
    </Panel>
  );
}

/** An open slot: its Random cards, and links to any made today with Create a quest. */
function QuestOffer(props: {
  offer: QuestOfferView;
  created: CreatedOfferView[];
  headingId: string;
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  return (
    <Panel as="section" tone="open" aria-labelledby={props.headingId} className="flex flex-col gap-2">
      <h2 id={props.headingId} className="flex items-center gap-2 text-lg font-semibold">
        <Tag>Open</Tag> Choose your quest
      </h2>
      <CreatedOffers offers={props.created} />
      <OfferCards offer={props.offer} sheet={props.sheet} onUpdate={props.onUpdate} onAccepted={props.onAccepted} />
    </Panel>
  );
}

/** The way back to cards from an attribute or a skill, which last until the day ends. */
function CreatedOffers({ offers }: { offers: CreatedOfferView[] }) {
  if (offers.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p className="opacity-80">Also dealt for you today:</p>
      {offers.map((o) => (
        <Link key={o.id} href={createQuestHref(o.source)} className={buttonClass("secondary", "sm")}>
          {o.source.name} cards
        </Link>
      ))}
    </div>
  );
}

/** A quest under way: its name, a wide progress bar with its numbers, and the way to turn it in. */
function ActiveQuest(props: { quest: ActiveQuestView; headingId: string; justAccepted: boolean }) {
  const { quest: q } = props;
  const progress = formatProgress(q.progress, q.targetAmount, q.unit);
  return (
    <Card as="article" className="flex flex-col gap-3">
      {props.justAccepted && <Notice role="status">Quest accepted. Activities you log from now on count toward it.</Notice>}
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={props.headingId} tabIndex={-1} className="text-xl font-bold outline-none">
            {nameBesideAmount(q.activityName, q.unit)}
          </h2>
          <XpReward xp={q.xpReward} />
        </div>
        <p className="text-xs opacity-75">{q.skillName}</p>
      </div>
      <div className="flex flex-col gap-1">
        <ProgressBar
          label={`${q.activityName} quest progress`}
          value={q.progress}
          max={q.targetAmount}
          percent={(q.progress / q.targetAmount) * 100}
          valueText={progress}
        />
        <p className="text-sm font-semibold tabular-nums">{progress}</p>
      </div>
      <MentorLine mentor={q.mentor} />
      <SafetyNote note={q.safetyNote} />
      <Link
        href={turnInHref(q.activityCode, q.remaining)}
        aria-label={`Turn in ${q.activityName}`}
        className={buttonClass("secondary", "md", "w-full text-center font-semibold")}
      >
        Turn in
      </Link>
    </Card>
  );
}

/** The most recent completed quests. `total` counts every one. */
function CompletedQuests({ quests, total }: { quests: CompletedQuestView[]; total: number }) {
  if (quests.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Completed quests</h2>
      {total > quests.length && <p className="text-sm opacity-70">Your latest {quests.length} of {total}.</p>}
      <ul className="flex flex-col gap-1">
        {quests.map((q) => (
          <li key={q.id} className="flex items-baseline justify-between gap-3 text-sm">
            <span>
              ✓ {nameBesideAmount(q.activityName, q.unit)} · {formatAmount(q.targetAmount, q.unit)}
            </span>
            <span className="shrink-0 opacity-70">+{q.xpPaid} XP</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
