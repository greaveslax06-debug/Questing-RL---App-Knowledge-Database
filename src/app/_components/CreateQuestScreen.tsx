"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { readCreateQuest, type CreateQuestInput } from "@/lib/quests";
import type { ApiError, CharacterResponse, CharacterSheet } from "@/lib/types";
import { COULD_NOT_REACH, OfferCards } from "./OfferCards";
import { SheetScreen } from "./SheetScreen";
import { Button, Notice, Reason, Divider, buttonClass } from "./ui";

// Create a quest for an attribute, a skill or an activity of the player's own (docs/QUEST_SYSTEM.md, Getting cards). Opening the
// screen asks the server for its cards: the ones already there, or new ones when there are none.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh. */
export function CreateQuestScreen() {
  const wanted = readCreateQuest(new URLSearchParams(useSearchParams().toString()));
  const visit = useRouter().bfcacheId;
  return (
    <SheetScreen key={visit} loading="Shuffling the quest cards…" questGuide>
      {(sheet, onUpdate) =>
        wanted ? (
          <CreateQuest key={JSON.stringify(wanted)} wanted={wanted} sheet={sheet} onUpdate={onUpdate} />
        ) : (
          <section className="flex flex-col gap-3">
            <h1 className="text-3xl font-bold leading-tight">Create a quest</h1>
            <p>Tap an attribute or skill on your character sheet.</p>
            <SheetLink />
          </section>
        )
      }
    </SheetScreen>
  );
}

function CreateQuest(props: {
  wanted: CreateQuestInput;
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
}) {
  const { wanted, sheet, onUpdate } = props;
  const router = useRouter();
  const [asking, setAsking] = useState(true);
  const [problem, setProblem] = useState<{ code: string; message: string } | null>(null);
  const [asks, setAsks] = useState(0);
  const askAgain = useCallback(() => {
    setAsking(true);
    setProblem(null);
    setAsks((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let found: typeof problem = null;
      try {
        const res = await fetch("/api/quests/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(wanted),
        });
        const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
        if (cancelled) return;
        if (res.ok && body && "character" in body) onUpdate(body.character);
        else found = body && "error" in body ? body.error : { code: "FAILED", message: "No cards came. Try again." };
      } catch {
        found = { code: "UNREACHABLE", message: COULD_NOT_REACH };
      }
      if (cancelled) return;
      setProblem(found);
      setAsking(false);
    })();
    return () => {
      cancelled = true;
    };
    // `wanted` is read from the link, and a new link remounts this through its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asks, onUpdate]);

  const id = "skillId" in wanted ? wanted.skillId : "ownActivityId" in wanted ? wanted.ownActivityId : wanted.attribute;
  const isElite = wanted.kind === "ELITE";
  const offer = sheet.createdOffers.find((o) => o.kind === wanted.kind && o.source.id === id);
  const name =
    offer?.source.name ??
    ("skillId" in wanted
      ? sheet.skillSlots.slots.find((s) => s.skillId === id)?.name
      : sheet.attributes.find((a) => a.code === id)?.name);
  const what = isElite ? "Create an Elite quest" : "Create a quest";
  const title = name ? `${what} for ${name}` : what;

  if (asking) return <p className="py-12 text-center text-quiet">Shuffling the quest cards…</p>;

  if (problem) {
    const full = problem.code === "QUEST_LOG_FULL";
    const toQuestLog = full || problem.code === "ALREADY_ON_QUEST" || problem.code === "NO_NEW_CARD";
    const retry = problem.code === "FAILED" || problem.code === "UNREACHABLE";
    return (
      <section className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold leading-tight">{full ? (isElite ? "No open Elite slot" : "Quest log full") : title}</h1>
        <p role="status">{problem.message}</p>
        {toQuestLog && (
          <Link href="/quests" className={buttonClass("primary", "md", "text-center")}>
            Open the quest log
          </Link>
        )}
        {retry && <Button onClick={askAgain}>Try again</Button>}
        <SheetLink />
      </section>
    );
  }

  if (!offer) {
    return (
      <section className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        <Notice role="status">Those cards are gone. New ones are ready.</Notice>
        <Button onClick={askAgain}>Deal new cards</Button>
      </section>
    );
  }

  return (
    <section aria-labelledby="create-quest-title" className="flex flex-col gap-4">
      <h1 id="create-quest-title" className="text-3xl font-bold leading-tight">
        {title}
      </h1>
      <Reason why="These cards wait here until you're ready." className="text-sm text-quiet">
        Fills your first open {isElite ? "Elite" : "quest"} slot.
      </Reason>
      <OfferCards key={offer.id} offer={offer} sheet={sheet} onUpdate={onUpdate} onAccepted={() => router.push("/quests")} />
      <Divider />
      <SheetLink />
    </section>
  );
}

function SheetLink() {
  return (
    <Link href="/" className={buttonClass("link", "md", "self-start text-sm")}>
      Back to your character sheet
    </Link>
  );
}
