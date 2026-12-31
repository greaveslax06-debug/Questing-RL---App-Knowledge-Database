"use client";

import { useEffect, useRef, useState } from "react";
import { formatDate, formatDuration } from "@/lib/format";
import { streakLength } from "@/lib/streaks";
import type { RecapView } from "@/lib/types";
import { useGameState } from "./GameState";
import { Button, Card, Divider, MomentDialog, InlineIcon, type MomentContent } from "./ui";

// The recaps at Levels 10 and 20 (docs/LEVEL_UNLOCKS.md, Level Recaps). Each opens by itself once,
// after the level-up's other moments (Moments.tsx) or at the next visit, and stays on the
// Achievements tab. The numbers are the server's, saved when the level was reached.

export function recapMoment(recap: RecapView): MomentContent {
  return {
    icon: "scroll",
    eyebrow: `Level ${recap.level} recap`,
    title: "Your journey so far",
    lines: [recap.fromStart ? "Everything since your first day." : "Everything since your last recap."],
  };
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-quiet">{name}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}

function RowGroup({ title, rows }: { title: string; rows: { name: string; value: string }[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-1 border-t border-frame-inner pt-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <dl className="flex flex-col gap-1">
        {rows.map((r) => (
          <Row key={r.name} {...r} />
        ))}
      </dl>
    </section>
  );
}

export function RecapDetails({ recap }: { recap: RecapView }) {
  return (
    <div className="flex w-full flex-col gap-3 text-left text-sm">
      <dl className="flex flex-col gap-1">
        {recap.title && <Row name="Title" value={recap.title} />}
        <Row name="Quests completed" value={String(recap.questsCompleted)} />
        <Row name="Time logged" value={formatDuration(recap.minutesLogged)} />
        <Row name="Best streak" value={streakLength(recap.bestStreak, "day")} />
      </dl>
      <RowGroup title="Top skills" rows={recap.topSkills.map((s) => ({ name: s.name, value: `Mastery ${s.mastery}` }))} />
      <RowGroup
        title="Attributes gained"
        rows={recap.attributes.map((a) => ({ name: a.name, value: `${a.from} to ${a.to}` }))}
      />
    </div>
  );
}

function RecapDialog({ recap, actionLabel, onClose }: { recap: RecapView; actionLabel: string; onClose: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <MomentDialog
      moment={recapMoment(recap)}
      momentKey={`recap-${recap.level}`}
      actionLabel={actionLabel}
      onAction={onClose}
      buttonRef={button}
    >
      <RecapDetails recap={recap} />
    </MomentDialog>
  );
}

/** The recap that hasn't been closed yet, such as when the app closed before it opened. */
export function useWaitingRecap(recaps: readonly RecapView[] | undefined): RecapView | null {
  const { closedRecaps } = useGameState();
  return recaps?.find((r) => !r.opened && !closedRecaps.has(r.level)) ?? null;
}

export function WaitingRecap({ recap }: { recap: RecapView }) {
  const { closeRecap } = useGameState();
  return <RecapDialog recap={recap} actionLabel="Onward" onClose={() => closeRecap(recap.level)} />;
}

/** The recaps on the Achievements tab, to open again. */
export function Recaps({ recaps }: { recaps: readonly RecapView[] }) {
  const [open, setOpen] = useState<RecapView | null>(null);
  if (recaps.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <Divider />
      <h3 className="text-xl font-semibold">Your journey</h3>
      <ul className="flex flex-col">
        {recaps.map((r) => (
          <Card as="li" key={r.level} padding="sm" className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-semibold">
                <InlineIcon name="scroll" className="text-accent" />
                Level {r.level} recap
              </span>
              <span className="text-sm text-quiet">{formatDate(`${r.reachedOn}T00:00:00Z`, "UTC")}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setOpen(r)} aria-label={`Open the Level ${r.level} recap`}>
              Open
            </Button>
          </Card>
        ))}
      </ul>
      {open && <RecapDialog recap={open} actionLabel="Close" onClose={() => setOpen(null)} />}
    </section>
  );
}
