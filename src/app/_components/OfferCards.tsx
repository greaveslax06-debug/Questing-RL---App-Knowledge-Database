"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/categories";
import { formatAmount, fullPool, howOften, whatToDo } from "@/lib/format";
import { PICK_BLOCK_LINES } from "@/lib/quests";
import type { ApiError, CharacterResponse, CharacterSheet, QuestCardView, QuestOfferView } from "@/lib/types";
import { ModifyCard, type CardChange } from "./ModifyCard";
import {
  Button,
  Divider,
  ErrorNotice,
  IconButton,
  Reason,
  RerollIcon,
  SafetyNote,
  SealIcon,
  ActivityBadge,
  cx,
} from "./ui";

// An offer's cards, with everything a player can do to one: accept, reroll, modify and reset.
// Used by the quest log for a slot's Random cards and by Create a quest, for Standard and Elite
// quests. It sends only the choice; the server checks it and sets the XP.

export const COULD_NOT_REACH = "Couldn't reach the guild hall. Check your connection and try again.";

type CardAction = "pick" | "reroll" | "reset" | "change";

export function OfferCards(props: {
  offer: QuestOfferView;
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  const { offer, sheet } = props;
  const { rerolls } = offer;
  const [busy, setBusy] = useState<string | null>(null);
  /** Shown with the card it happened on, so it's in view. */
  const [error, setError] = useState<{ position: number; message: string } | null>(null);
  /** The card whose Modify form is open. */
  const [modifying, setModifying] = useState<number | null>(null);

  async function act(action: CardAction, position: number, change?: CardChange) {
    setBusy(`${action}-${position}`);
    setError(null);
    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(offer.id)}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position, ...change }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        setModifying(null);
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
    <>
      <p className="text-sm text-quiet">
        Rerolls: {rerolls.left} of {rerolls.perDay}
      </p>
      {offer.cards.map((card, i) => {
        const message = error?.position === card.position ? error.message : null;
        const shown = modifying === card.position && offer.modifiedXp !== null ? (
          <ModifyCard
            card={card}
            kind={offer.kind}
            attributes={sheet.attributes}
            xp={offer.modifiedXp}
            saving={busy !== null}
            error={message}
            onSave={(change) => act("change", card.position, change)}
            onCancel={() => {
              setError(null);
              setModifying(null);
            }}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <QuestCard
              card={card}
              offer={offer}
              busy={busy}
              canReroll={rerolls.left > 0}
              onAct={(action) => act(action, card.position)}
              onModify={() => {
                setError(null);
                setModifying(card.position);
              }}
            />
            <ErrorNotice>{message}</ErrorNotice>
          </div>
        );
        return (
          <Fragment key={card.position}>
            {i > 0 && <Divider />}
            {shown}
          </Fragment>
        );
      })}
    </>
  );
}

function QuestCard(props: {
  card: QuestCardView;
  offer: QuestOfferView;
  busy: string | null;
  canReroll: boolean;
  onAct: (action: "pick" | "reroll" | "reset") => void;
  onModify: () => void;
}) {
  const { card, offer, busy, canReroll } = props;
  const often = howOften({ kind: offer.kind, sessions: card.sessions });
  const sealed = card.blocked === "SEALED";
  const paysLess = card.fullPool && fullPool(card.fullPool);
  const faded = card.blocked !== null && "opacity-90 grayscale";
  return (
    <article className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div className={cx("flex min-w-0 flex-1 items-center gap-3", faded)}>
          <ActivityBadge art={card.art} />
          <p className="min-w-0 text-sm text-quiet">
            {card.skillName} · {CATEGORY_LABELS[card.category]}
          </p>
        </div>
        <IconButton
          label={canReroll ? `Reroll ${card.activityName}` : "No rerolls left in this slot today"}
          onClick={() => props.onAct("reroll")}
          disabled={busy !== null || !canReroll}
        >
          <RerollIcon className={busy === `reroll-${card.position}` ? "size-7 motion-safe:animate-spin" : "size-7"} />
        </IconButton>
      </div>
      <div className={cx("flex flex-col gap-2", faded)}>
        <h3 className="text-2xl font-bold leading-tight text-gold-leaf">{whatToDo(card)}</h3>
        {often && <p className="font-semibold">{often}</p>}
        {offer.days !== null && (
          <p className="text-sm font-semibold text-accent">{formatAmount(offer.days, "DAYS")} to see it through</p>
        )}
        <MentorLine mentor={card.mentor} />
        <SafetyNote note={card.safetyNote} />
      </div>
      {card.blocked && (
        <p className="flex items-start gap-2 text-sm font-semibold">
          {sealed && <SealIcon className="size-8 text-accent" />}
          <span>
            {PICK_BLOCK_LINES[card.blocked]}{" "}
            {sealed && (
              <Link href="/settings" className="inline-flex min-h-touch items-center underline">
                Open Settings
              </Link>
            )}
          </span>
        </p>
      )}
      {paysLess && (
        <Reason why={paysLess.why} className="text-sm">
          {paysLess.line}
        </Reason>
      )}
      <div className="flex items-end justify-between gap-6">
        <p className="flex shrink-0 flex-col leading-none">
          <span className="text-sm text-quiet">Reward</span>
          <span className="font-display text-3xl font-bold text-xp">
            <CardXp card={card} />
          </span>
        </p>
        <Button
          size="lg"
          onClick={() => props.onAct("pick")}
          disabled={busy !== null || card.blocked !== null}
          className="min-w-0 flex-1"
        >
          {sealed ? "Sealed" : busy === `pick-${card.position}` ? "Accepting…" : "Accept quest"}
        </Button>
      </div>
      {offer.modifiedXp !== null && (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={props.onModify}
            disabled={busy !== null}
            aria-label={`Modify ${card.activityName}`}
            className="flex-1"
          >
            Modify
          </Button>
          {card.dealt && (
            <Button
              variant="secondary"
              onClick={() => props.onAct("reset")}
              disabled={busy !== null}
              aria-label={`Reset card to ${card.dealt.activityName}`}
              className="flex-1"
            >
              {busy === `reset-${card.position}` ? "Resetting…" : "Reset card"}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

/** "18 XP" crossed out, then "10 XP", on a changed card. */
function CardXp({ card }: { card: QuestCardView }) {
  if (!card.dealt || card.dealt.xpReward === card.xpReward) return <>{card.xpReward} XP</>;
  return (
    <>
      <span className="sr-only">Was </span>
      <s className="text-base text-quiet">{card.dealt.xpReward}</s>
      <span className="sr-only">, now</span> {card.xpReward} XP
    </>
  );
}

export function MentorLine({ mentor }: { mentor: { line: string; speaker: string } }) {
  return (
    <p className="text-quiet">
      “{mentor.line}” <span className="whitespace-nowrap font-bold text-foreground">{mentor.speaker}</span>
    </p>
  );
}
