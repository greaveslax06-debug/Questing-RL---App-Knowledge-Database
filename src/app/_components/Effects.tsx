"use client";

import { useSyncExternalStore } from "react";
import { amountDone, formatTimeLeft } from "@/lib/format";
import { SLEEP_RATING_LABELS } from "@/lib/sleep";
import type { EffectView } from "@/lib/types";
import { Card, ChevronIcon, cx } from "./ui";

// The active buffs and debuffs on the Character tab (docs/BUFFS_DEBUFFS.md, Display). The server
// decides what's active and when it ends; this only counts down to it.

const MINUTE_MS = 60_000;
const everyMinute = (tick: () => void) => {
  const timer = setInterval(tick, MINUTE_MS / 4);
  return () => clearInterval(timer);
};
const currentMinute = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

export function Effects({ effects }: { effects: EffectView[] }) {
  const now = useSyncExternalStore(everyMinute, currentMinute, () => 0);
  const active = effects.filter((e) => Date.parse(e.endsAt) > now);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Buffs and debuffs</h2>
      {active.length === 0 ? (
        <p className="text-sm opacity-70">
          None right now. Meditate, train or spend time outdoors, and what you do next earns more.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {active.map((e) => (
            <li key={e.name}>
              <EffectCard effect={e} now={now} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export const effectIcon = (kind: EffectView["kind"]) => (kind === "BUFF" ? "🌟" : "🍂");

function EffectCard({ effect, now }: { effect: EffectView; now: number }) {
  return (
    <Card as="details" padding="sm" className="group">
      <summary className="flex cursor-pointer list-none items-start gap-2">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">
              <span aria-hidden="true">{effectIcon(effect.kind)} </span>
              {effect.name}
            </span>
            <span className="shrink-0 text-xs opacity-70">{formatTimeLeft(Date.parse(effect.endsAt) - now)}</span>
          </span>
          <span className={cx("text-sm", effect.kind === "BUFF" && "text-accent")}>{effect.does}</span>
        </span>
        <ChevronIcon className="mt-0.5 size-5 opacity-60 group-open:rotate-180" />
      </summary>
      <div className="mt-2 flex flex-col gap-1 text-sm">
        {effect.note && <p className="italic opacity-80">{effect.note}</p>}
        {effect.checkIn && (
          <>
            <p className="opacity-70">Earned by</p>
            <p>Morning check-in · {SLEEP_RATING_LABELS[effect.checkIn]}</p>
          </>
        )}
        {effect.earnedBy.length > 0 && (
          <>
            <p className="opacity-70">{effect.kind === "BUFF" ? "Earned by" : "From"}</p>
            <ul className="flex flex-col gap-1">
              {effect.earnedBy.map((log) => {
                const done = amountDone(log.activityName, log.amount, log.unit);
                return (
                  <li key={log.id}>
                    {done.name} · {done.amount}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}
