"use client";

import { useSyncExternalStore } from "react";
import { formatAmount, formatTimeLeft } from "@/lib/format";
import { SLEEP_RATING_LABELS } from "@/lib/sleep";
import type { EffectView } from "@/lib/types";
import { ActivityBadge, Card, ChevronIcon, Medallion, Reason, cx, type GameIconName } from "./ui";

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
      <h2 className="sr-only">Buffs and debuffs</h2>
      {active.length === 0 ? (
        <Reason
          centered
          why="Meditate, train or spend time outdoors, and what you do next earns more."
          className="text-sm text-quiet"
        >
          No buffs right now.
        </Reason>
      ) : (
        <ul className="flex flex-col">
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

/** The icon of what earned a buff last, a moon for a night's sleep, and a grey leaf for a debuff. */
function EffectBadge({ effect }: { effect: EffectView }) {
  const log = effect.earnedBy.at(-1);
  if (effect.kind === "DEBUFF") return <Medallion icon="leaf" tone="tone-vitality" size="sm" />;
  if (effect.checkIn) return <Medallion icon="moon" tone="tone-knowledge" size="sm" />;
  return log ? <ActivityBadge art={log.art} size="sm" /> : <Medallion icon="star" tone="tone-gold" size="sm" />;
}

function EffectCard({ effect, now }: { effect: EffectView; now: number }) {
  return (
    <Card as="details" className="group">
      <summary className="flex cursor-pointer list-none items-center gap-3">
        <EffectBadge effect={effect} />
        {/* The time left goes under the text on the smallest phones. */}
        <span className="flex min-w-0 flex-1 flex-col phone:flex-row phone:items-center phone:gap-3">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">{effect.name}</span>
            <span className="text-sm text-quiet">{effect.does}</span>
          </span>
          <span className={cx("shrink-0 text-sm font-semibold", effect.kind === "BUFF" ? "text-good" : "text-quiet")}>
            {formatTimeLeft(Date.parse(effect.endsAt) - now)}
          </span>
        </span>
        <ChevronIcon className="size-4 text-quiet group-open:rotate-180" />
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
