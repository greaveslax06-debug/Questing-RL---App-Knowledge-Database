"use client";

import { useSyncExternalStore } from "react";
import { formatAmount, formatTimeLeft } from "@/lib/format";
import { SLEEP_RATING_LABELS } from "@/lib/sleep";
import type { EffectView } from "@/lib/types";
import { Card, ChevronIcon, InlineIcon, cx, type GameIconName } from "./ui";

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
      <h2 className="text-xl font-semibold">Buffs and debuffs</h2>
      {active.length === 0 ? (
        <p className="text-sm text-quiet">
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

export const effectIcon = (kind: EffectView["kind"]): GameIconName => (kind === "BUFF" ? "star" : "leaf");

function EffectCard({ effect, now }: { effect: EffectView; now: number }) {
  return (
    <Card as="details" padding="sm" className="group">
      <summary className="flex cursor-pointer list-none items-start gap-2">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">
              <InlineIcon name={effectIcon(effect.kind)} className={effect.kind === "BUFF" ? "text-accent" : "text-quiet"} />
              {effect.name}
            </span>
            <span className="shrink-0 text-xs text-quiet">{formatTimeLeft(Date.parse(effect.endsAt) - now)}</span>
          </span>
          <span className={cx("text-sm", effect.kind === "BUFF" && "text-accent")}>{effect.does}</span>
        </span>
        <ChevronIcon className="mt-0.5 size-5 text-quiet group-open:rotate-180" />
      </summary>
      <div className="mt-2 flex flex-col gap-1 text-sm">
        {effect.note && <p className="italic text-quiet">{effect.note}</p>}
        {effect.checkIn && (
          <>
            <p className="text-quiet">Earned by</p>
            <p>Morning check-in · {SLEEP_RATING_LABELS[effect.checkIn]}</p>
          </>
        )}
        {effect.earnedBy.length > 0 && (
          <>
            <p className="text-quiet">{effect.kind === "BUFF" ? "Earned by" : "From"}</p>
            <ul className="flex flex-col gap-1">
              {effect.earnedBy.map((log) => (
                <li key={log.id}>
                  {log.activityName} · {formatAmount(log.amount, log.unit)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </Card>
  );
}
