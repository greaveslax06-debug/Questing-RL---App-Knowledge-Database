"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatGameDate, formatWeekday } from "@/lib/format";
import type { ApiError, CharacterResponse, CharacterSheet } from "@/lib/types";
import type { SheetUpdate } from "./SheetScreen";
import { Button, ErrorNotice, MomentDialog, InlineIcon, buttonClass } from "./ui";

// The ways into finishing yesterday's logout (docs/LOGOUT_RITUAL.md): the question that comes
// before anything else in the morning, and the link that stays on the character sheet until
// midnight. The screen itself is FinishYesterdayScreen.tsx.

type Yesterday = NonNullable<CharacterSheet["yesterday"]>;

export const FINISH_YESTERDAY_HREF = "/finish-yesterday";

/** "Monday closed before you ended it. Anything to add?" Skip only puts the question away. */
export function YesterdayQuestion(props: {
  yesterday: Yesterday;
  onUpdate: SheetUpdate;
  /** The day can't be finished any more: load the sheet again. */
  onGone: () => void;
}) {
  const { id, gameDate } = props.yesterday;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => yes.current?.focus(), []);

  async function skip() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/day/yesterday/skip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayId: id }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character, body.events);
        return;
      }
      if (body && "error" in body && body.error.code === "DAY_NOT_OPEN") props.onGone();
      else setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <MomentDialog
      moment={{
        icon: "reading",
        eyebrow: formatGameDate(gameDate),
        title: "Anything to add?",
        lines: [
          `${formatWeekday(gameDate)} closed before you ended it. If you did something that isn't written down yet, it still counts.`,
        ],
      }}
      momentKey="yesterday"
      actionLabel={busy ? "Turning the page…" : "Skip"}
      actionVariant="secondary"
      onAction={() => void skip()}
    >
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <Button ref={yes} size="lg" disabled={busy} className="mt-2 w-full" onClick={() => router.push(FINISH_YESTERDAY_HREF)}>
        Yes, finish {formatWeekday(gameDate)}
      </Button>
    </MomentDialog>
  );
}

/** The way back after Skip, on the character sheet until midnight. */
export function FinishYesterdayLink({ yesterday }: { yesterday: Yesterday }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <Link href={FINISH_YESTERDAY_HREF} className={buttonClass("secondary", "md")}>
        <InlineIcon name="reading" />
        Finish yesterday
      </Link>
      <p className="text-sm text-quiet">
        {formatWeekday(yesterday.gameDate)} is open until midnight, and what you add still counts toward your quests.
      </p>
    </div>
  );
}
