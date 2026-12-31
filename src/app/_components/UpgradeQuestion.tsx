"use client";

import { useEffect, useRef, useState } from "react";
import { howOften, whatToDo } from "@/lib/format";
import { RARITY_LABELS } from "@/lib/quests";
import type { ApiError, CharacterResponse, CharacterSheet, QuestAskView, QuestKind, UpgradeOfferView } from "@/lib/types";
import { COULD_NOT_REACH } from "./OfferCards";
import { useFirstTime } from "./useFirstTime";
import { XpReward } from "./XpReward";
import { Button, DialogCard, ErrorNotice, FramedCard, RarityTag, Reason, SafetyNote, ActivityIcon } from "./ui";

/**
 * The upgrade a pick rolled, answered as the last step of accepting the quest. It can't be put
 * away: the quest starts with the answer, whichever it is. It's here again on the next visit to
 * the quest log if the app was closed first.
 */
export function UpgradeQuestion(props: {
  offer: UpgradeOfferView;
  onUpdate: (sheet: CharacterSheet) => void;
  onAnswered: () => void;
  /** It was answered elsewhere: load the sheet again. */
  onGone: () => void;
}) {
  const { questId, kind, picked, upgrade } = props.offer;
  const [saving, setSaving] = useState<"ACCEPT" | "KEEP" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);

  // The card and not a button, so a stray Enter doesn't answer.
  useEffect(() => card.current?.focus(), []);

  async function answer(choice: "ACCEPT" | "KEEP") {
    setSaving(choice);
    setError(null);
    try {
      const res = await fetch(`/api/quests/${questId}/upgrade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: choice }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character);
        props.onAnswered();
        return;
      }
      if (body && "error" in body && ["QUEST_NOT_FOUND", "NO_QUESTION_WAITING"].includes(body.error.code)) props.onGone();
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError(COULD_NOT_REACH);
    }
    setSaving(null);
  }

  return (
    <DialogCard ref={card} labelledBy="upgrade-title" describedBy="upgrade-detail">
      <p className="text-xs font-semibold uppercase tracking-eyebrow text-quiet">
        {upgrade ? "Fortune smiles on you" : "One last step"}
      </p>
      <h2 id="upgrade-title" tabIndex={-1} className="text-3xl font-bold">
        {upgrade ? `${RARITY_LABELS[upgrade.rarity]} upgrade` : "Your quest is ready"}
      </h2>
      <div id="upgrade-detail" className="text-sm text-quiet">
        {upgrade ? (
          <WhatUpgradesDo />
        ) : (
          <Reason centered why="The upgrade it was offered isn't open to you right now.">
            It begins as you picked it.
          </Reason>
        )}
      </div>
      {upgrade && (
        <FramedCard rarity={upgrade.rarity} className="flex w-full flex-col gap-2 text-left">
          <div className="flex items-center justify-between gap-3">
            <RarityTag rarity={upgrade.rarity} />
            <XpReward xp={upgrade.xpReward} />
          </div>
          <Asks asks={upgrade.asks} kind={kind} />
        </FramedCard>
      )}
      <FramedCard className="flex w-full flex-col gap-2 text-left">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">As you picked it</span>
          <XpReward xp={picked.xpReward} />
        </div>
        <Asks asks={picked.asks} kind={kind} />
      </FramedCard>
      {upgrade && (
        <Button size="lg" onClick={() => answer("ACCEPT")} disabled={saving !== null} className="mt-2 w-full">
          {saving === "ACCEPT" ? "Upgrading…" : "Take the upgrade"}
        </Button>
      )}
      <Button
        size="lg"
        variant={upgrade ? "secondary" : undefined}
        onClick={() => answer("KEEP")}
        disabled={saving !== null}
        className="w-full"
      >
        {saving === "KEEP" ? "Starting…" : upgrade ? "Keep it as it is" : "Begin the quest"}
      </Button>
      <ErrorNotice>{error}</ErrorNotice>
    </DialogCard>
  );
}

function WhatUpgradesDo() {
  const inFull = useFirstTime("quest-upgrade");
  return (
    <p>
      {inFull ? "This quest can become a greater one. It asks for more and pays more. Choose how it begins." : "Asks for more, pays more."}
    </p>
  );
}

function Asks({ asks, kind }: { asks: QuestAskView[]; kind: QuestKind }) {
  return (
    <ul className="flex flex-col gap-2">
      {asks.map((a) => (
        <li key={a.activityName} className="flex flex-col gap-1">
          <span className="flex items-center gap-2 font-semibold">
            <ActivityIcon art={a.art} />
            {whatToDo(a)}
          </span>
          {kind === "ELITE" && <span className="text-sm text-quiet">{howOften({ kind, sessions: a.sessions })}</span>}
          <SafetyNote note={a.safetyNote} />
        </li>
      ))}
    </ul>
  );
}
