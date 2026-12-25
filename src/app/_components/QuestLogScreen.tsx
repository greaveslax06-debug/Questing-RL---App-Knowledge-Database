"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS } from "@/lib/categories";
import { formatAmount, formatFraction, nameBesideAmount } from "@/lib/format";
import { turnInHref } from "@/lib/turnIn";
import type {
  ActiveQuestView,
  ApiError,
  CharacterResponse,
  CharacterSheet,
  CompletedQuestView,
  QuestCardView,
  QuestOfferView,
} from "@/lib/types";
import { SheetScreen } from "./SheetScreen";
import { Button, ErrorNotice, Eyebrow, IconButton, Notice, ParchmentCard, RerollIcon, SafetyNote, buttonClass } from "./ui";

// The quest log: one open slot's cards to choose from, the active quests, then the
// completed ones. Renders what the API returns; it works nothing out.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh. */
export function QuestLogScreen() {
  return <QuestLogVisit key={useRouter().bfcacheId} />;
}

function QuestLogVisit() {
  return (
    <SheetScreen loading="Unrolling your quest log…" newDayChoice>
      {(sheet, onUpdate) => <QuestLog sheet={sheet} onUpdate={onUpdate} />}
    </SheetScreen>
  );
}

function QuestLog({ sheet, onUpdate }: { sheet: CharacterSheet; onUpdate: (sheet: CharacterSheet) => void }) {
  /** The quest accepted last on this visit. Accepting it brings up the next open slot's cards. */
  const [accepted, setAccepted] = useState<{ name: string } | null>(null);
  const top = useRef<HTMLHeadingElement>(null);

  // The next slot's cards take the place of the ones just chosen from, so start at the top.
  useEffect(() => {
    if (!accepted) return;
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [accepted]);

  const offers = sheet.questSlots.flatMap((s) => (s.offer && !s.quest ? [s.offer] : []));
  const quests = sheet.questSlots.flatMap((s) => (s.quest ? [s.quest] : []));
  const waiting = sheet.questSlots.some((s) => !s.offer && !s.quest);
  const offer = offers[0];

  return (
    <div className="flex flex-col gap-6">
      <h1 ref={top} tabIndex={-1} className="text-2xl font-bold outline-none">
        Quest log
      </h1>
      {accepted && <Notice role="status">Quest accepted: {accepted.name}.</Notice>}

      {offer && (
        <QuestOffer
          key={offer.id}
          offer={offer}
          slotsOpen={offers.length}
          onUpdate={onUpdate}
          onAccepted={(name) => setAccepted({ name })}
        />
      )}

      {quests.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Active quests</h2>
          <p className="text-sm opacity-70">Activities you log after accepting a quest count toward it.</p>
          {quests.map((q) => (
            <ActiveQuest key={q.id} quest={q} />
          ))}
        </section>
      )}
      {/* Only once no cards are left to choose from: an open slot's cards come first. */}
      {waiting && !offer && (
        <p className="text-sm opacity-70">
          You&apos;ve done so much today that no new quests are left to offer. Fresh ones arrive with the new day.
        </p>
      )}
      <CompletedQuests quests={sheet.completedQuests} />
    </div>
  );
}

/** One open slot's cards. The other open slots wait their turn. */
function QuestOffer(props: {
  offer: QuestOfferView;
  slotsOpen: number;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: (activityName: string) => void;
}) {
  const { offer, slotsOpen } = props;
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
        if (action === "pick") props.onAccepted(card.activityName);
      } else {
        setError({ position, message: body && "error" in body ? body.error.message : "That didn't work. Try again." });
      }
    } catch {
      setError({ position, message: "Couldn't reach the guild hall. Check your connection and try again." });
    }
    setBusy(null);
  }

  return (
    <section className="flex flex-col gap-2">
      {slotsOpen > 1 && <Eyebrow>{slotsOpen} open quest slots</Eyebrow>}
      <h2 className="text-lg font-semibold">A new quest awaits</h2>
      <p className="text-sm opacity-70">
        {slotsOpen > 1 ? "Choose your path. The next slot's cards come after this one." : "Choose your path."}
      </p>
      {offer.cards.map((card) => (
        <div key={card.position} className="flex flex-col">
          <QuestCard
            card={card}
            busy={busy}
            onPick={() => act("pick", card)}
            onReroll={() => act("reroll", card)}
          />
          {error?.position === card.position && <ErrorNotice>{error.message}</ErrorNotice>}
        </div>
      ))}
    </section>
  );
}

function QuestCard(props: { card: QuestCardView; busy: string | null; onPick: () => void; onReroll: () => void }) {
  const { card, busy } = props;
  const canReroll = card.rerollsLeft > 0;
  return (
    <ParchmentCard
      badge={`${card.xpReward} XP`}
      corner={
        <IconButton
          label={canReroll ? `Reroll ${card.activityName}` : `${card.activityName} was already rerolled`}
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
      <QuestFace
        kind={`${card.skillName} · ${CATEGORY_LABELS[card.category]}`}
        name={nameBesideAmount(card.activityName, card.unit)}
        target={formatAmount(card.targetAmount, card.unit)}
        mentor={card.mentor}
      />
      <SafetyNote note={card.safetyNote} />
      <Button onClick={props.onPick} disabled={busy !== null} className="w-full font-semibold">
        {busy === `pick-${card.position}` ? "Accepting…" : "Accept quest"}
      </Button>
    </ParchmentCard>
  );
}

function ActiveQuest({ quest: q }: { quest: ActiveQuestView }) {
  return (
    <ParchmentCard
      badge={`${q.xpReward} XP`}
      pill={{
        label: `${q.activityName} quest progress`,
        value: q.progress,
        max: q.targetAmount,
        text: formatFraction(q.progress, q.targetAmount),
      }}
    >
      <QuestFace
        kind={q.skillName}
        name={nameBesideAmount(q.activityName, q.unit)}
        target={formatAmount(q.targetAmount, q.unit)}
        mentor={q.mentor}
      />
      <SafetyNote note={q.safetyNote} />
      <Link
        href={turnInHref(q.activityCode, q.remaining)}
        aria-label={`Turn in ${q.activityName}`}
        className={buttonClass("secondary", "md", "w-full text-center font-semibold")}
      >
        Turn in
      </Link>
    </ParchmentCard>
  );
}

/** What every quest card says: its skill, the objective in large text, and the mentor's line. */
function QuestFace(props: { kind: string; name: string; target: string; mentor: { line: string; speaker: string } }) {
  return (
    <>
      <p className="px-9 text-xs opacity-75">{props.kind}</p>
      <h3 className="flex flex-col gap-1 text-balance">
        <span className="font-display text-2xl font-bold tracking-heading">{props.name}</span>{" "}
        <span className="text-xl font-semibold">{props.target}</span>
      </h3>
      <p className="text-sm italic opacity-85">
        “{props.mentor.line}” <span className="whitespace-nowrap not-italic opacity-80">— {props.mentor.speaker}</span>
      </p>
    </>
  );
}

function CompletedQuests({ quests }: { quests: CompletedQuestView[] }) {
  if (quests.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Completed quests</h2>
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
