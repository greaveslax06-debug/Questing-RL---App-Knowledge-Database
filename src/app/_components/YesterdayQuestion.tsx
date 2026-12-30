"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatGameDate } from "@/lib/format";
import { logForDayHref } from "@/lib/turnIn";
import type { ApiError, CharacterResponse, CharacterSheet } from "@/lib/types";
import type { SheetUpdate } from "./SheetScreen";
import { Button, ErrorNotice, MomentDialog } from "./ui";

/**
 * The question that comes before anything else in the morning, when nothing was logged yesterday
 * (docs/LOGOUT_RITUAL.md, Logging for Another Day). It opens the log form with that day picked. Not
 * now puts it away; the day can still be logged to.
 */
export function YesterdayQuestion(props: {
  yesterday: NonNullable<CharacterSheet["yesterdayQuestion"]>;
  onUpdate: SheetUpdate;
}) {
  const { dayId, gameDate } = props.yesterday;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = useRef<HTMLButtonElement>(null);
  useEffect(() => open.current?.focus(), []);

  async function notNow() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/day/yesterday/skip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayId }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character, body.events);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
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
        title: "Nothing logged yesterday. Add something?",
        lines: [],
      }}
      momentKey="yesterday"
      actionLabel="Not now"
      actionVariant="secondary"
      onAction={() => void notNow()}
    >
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <Button ref={open} size="lg" disabled={busy} className="mt-2 w-full" onClick={() => router.push(logForDayHref(dayId))}>
        Open the log
      </Button>
    </MomentDialog>
  );
}
