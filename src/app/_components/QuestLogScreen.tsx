"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS } from "@/lib/categories";
import {
  formatAmount,
  formatFraction,
  formatGameDate,
  formatProgress,
  formatQuestsCompleted,
  nameBesideAmount,
} from "@/lib/format";
import { turnInHref } from "@/lib/turnIn";
import type {
  ActiveQuestView,
  ApiError,
  CharacterResponse,
  CharacterSheet,
  CompletedQuestView,
  QuestCardView,
  QuestOfferView,
  QuestSlotView,
} from "@/lib/types";
import { SheetScreen } from "./SheetScreen";
import { XpReward } from "./XpReward";
import {
  Button,
  Card,
  ErrorNotice,
  Eyebrow,
  IconButton,
  Notice,
  Panel,
  ParchmentCard,
  ProgressBar,
  RerollIcon,
  SafetyNote,
  Tag,
  buttonClass,
} from "./ui";

// The quest log: a panel for each quest slot, with its active quest or the cards to choose
// from, then the completed quests. Renders what the API returns; it works nothing out.

const COULD_NOT_REACH = "Couldn't reach the guild hall. Check your connection and try again.";

/** Next.js keeps a visited page's state, so the key starts each new visit fresh. */
export function QuestLogScreen() {
  return <QuestLogVisit key={useRouter().bfcacheId} />;
}

function QuestLogVisit() {
  return (
    <SheetScreen loading="Unrolling your quest log…" newDayChoice>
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
  justAccepted: boolean;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  const { slot } = props;
  const headingId = slotHeadingId(slot.slotIndex);
  if (slot.quest) {
    return <ActiveQuest quest={slot.quest} headingId={headingId} justAccepted={props.justAccepted} />;
  }
  if (slot.offer) {
    return (
      <QuestOffer
        key={slot.offer.id}
        offer={slot.offer}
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
    </Panel>
  );
}

/** An open slot's cards, and the rerolls it has left today. */
function QuestOffer(props: {
  offer: QuestOfferView;
  headingId: string;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  const { offer } = props;
  const { rerolls } = offer;
  const [busy, setBusy] = useState<string | null>(null);
  /** Shown under the card it happened on, so it's in view. */
  const [error, setError] = useState<{ position: number; message: string } | null>(null);

  async function act(action: "pick" | "reroll", card: QuestCardView) {
    const { position } = card;
    setBusy(`${action}-${position}`);
    setError(null);
    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(offer.id)}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character);
        if (action === "pick") props.onAccepted();
      } else {
        setError({ position, message: body && "error" in body ? body.error.message : "That didn't work. Try again." });
      }
    } catch {
      setError({ position, message: COULD_NOT_REACH });
    }
    setBusy(null);
  }

  return (
    <Panel as="section" tone="open" aria-labelledby={props.headingId} className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h2 id={props.headingId} className="flex items-center gap-2 text-lg font-semibold">
          <Tag>Open</Tag> Choose your quest
        </h2>
        <p className="text-sm opacity-80">
          Rerolls left today: {rerolls.left} of {rerolls.perDay}
        </p>
      </div>
      {offer.cards.map((card) => (
        <div key={card.position} className="flex flex-col">
          <QuestCard
            card={card}
            busy={busy}
            canReroll={rerolls.left > 0}
            onPick={() => act("pick", card)}
            onReroll={() => act("reroll", card)}
          />
          {error?.position === card.position && <ErrorNotice>{error.message}</ErrorNotice>}
        </div>
      ))}
    </Panel>
  );
}

function QuestCard(props: {
  card: QuestCardView;
  busy: string | null;
  canReroll: boolean;
  onPick: () => void;
  onReroll: () => void;
}) {
  const { card, busy, canReroll } = props;
  return (
    <ParchmentCard
      badge={`${card.xpReward} XP`}
      corner={
        <IconButton
          label={canReroll ? `Reroll ${card.activityName}` : "No rerolls left in this slot today"}
          onClick={props.onReroll}
          disabled={busy !== null || !canReroll}
        >
          <RerollIcon
            className={busy === `reroll-${card.position}` ? "size-7 motion-safe:animate-spin" : "size-7"}
          />
        </IconButton>
      }
      pill={{
        label: `${card.activityName} quest progress`,
        value: 0,
        max: card.targetAmount,
        text: formatFraction(0, card.targetAmount),
      }}
    >
      <p className="px-9 text-xs opacity-75">
        {card.skillName} · {CATEGORY_LABELS[card.category]}
      </p>
      <h3 className="flex flex-col gap-1 text-balance">
        <span className="font-display text-2xl font-bold tracking-heading">
          {nameBesideAmount(card.activityName, card.unit)}
        </span>{" "}
        <span className="text-xl font-semibold">{formatAmount(card.targetAmount, card.unit)}</span>
      </h3>
      <MentorLine mentor={card.mentor} />
      <SafetyNote note={card.safetyNote} />
      <Button onClick={props.onPick} disabled={busy !== null} className="w-full font-semibold">
        {busy === `pick-${card.position}` ? "Accepting…" : "Accept quest"}
      </Button>
    </ParchmentCard>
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

function MentorLine({ mentor }: { mentor: { line: string; speaker: string } }) {
  return (
    <p className="text-sm italic opacity-85">
      “{mentor.line}” <span className="whitespace-nowrap not-italic opacity-80">— {mentor.speaker}</span>
    </p>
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
