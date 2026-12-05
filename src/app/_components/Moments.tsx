"use client";

import { useEffect, useRef, useState } from "react";
import type { GameEvent } from "@/lib/types";

// Moments: the quest-complete, achievement, level-up and new-skill celebrations, shown one
// at a time from the events an API call returns (M7 of docs/IMPLEMENTATION_SPEC.md). The
// server decides what happened; this only shows it, in the order the server sent it.

type Moment = {
  key: string;
  icon: string;
  eyebrow: string;
  title: string;
  detail?: string;
  lines?: string[];
  big?: boolean;
};

type CharacterUnlock = { level: number; questSlots: number; skillSlots: number } | null;

function unlockLines(u: { questSlots: number; skillSlots: number }): string[] {
  const lines: string[] = [];
  if (u.questSlots > 0) {
    lines.push(u.questSlots === 1 ? "A new quest slot opens. Fresh quest cards await." : `${u.questSlots} new quest slots open.`);
  }
  if (u.skillSlots > 0) {
    lines.push(u.skillSlots === 1 ? "A new skill slot opens. Choose a skill to train." : `${u.skillSlots} new skill slots open.`);
  }
  return lines;
}

function nextUnlockLine(next: CharacterUnlock): string | null {
  if (!next) return null;
  const what = [
    next.questSlots > 0 ? (next.questSlots === 1 ? "a quest slot" : `${next.questSlots} quest slots`) : null,
    next.skillSlots > 0 ? (next.skillSlots === 1 ? "a skill slot" : `${next.skillSlots} skill slots`) : null,
  ]
    .filter(Boolean)
    .join(" and ");
  return `Next: Level ${next.level} brings ${what}.`;
}

/** The events worth a moment, in the order they arrived. XP and new offers show elsewhere. */
export function momentsFrom(events: readonly GameEvent[], nextUnlock: CharacterUnlock = null): Moment[] {
  return events.flatMap((e, i): Moment[] => {
    const key = `${e.type}-${i}`;
    switch (e.type) {
      case "QUEST_COMPLETED":
        return [{ key, icon: "⚔️", eyebrow: "Quest complete", title: e.activityName, detail: `+${e.xpReward} XP` }];
      case "ACHIEVEMENT_UNLOCKED":
        return [{ key, icon: "🏆", eyebrow: "Achievement unlocked", title: e.title, detail: `+${e.xpReward} XP` }];
      case "LEVEL_UP": {
        const next = nextUnlockLine(nextUnlock);
        return [
          {
            key,
            icon: "✨",
            eyebrow: "Level up!",
            title: `Level ${e.to}`,
            lines: [...unlockLines(e.unlocks), ...(next ? [next] : [])],
            big: true,
          },
        ];
      }
      case "NEW_SKILL":
        return [{ key, icon: "🌱", eyebrow: "New skill", title: e.skillName, detail: "Reached Mastery 1. Your training begins." }];
      case "SKILL_LEVEL_UP":
        return [{ key, icon: "📈", eyebrow: "Mastery up", title: e.skillName, detail: `Reached Mastery ${e.to}.` }];
      default:
        return [];
    }
  });
}

/**
 * Shows the moments in `events` one after another, then calls `onDone`. Renders nothing
 * when there are none.
 */
export function MomentOverlay(props: {
  events: readonly GameEvent[];
  nextUnlock?: CharacterUnlock;
  onDone: () => void;
}) {
  const moments = momentsFrom(props.events, props.nextUnlock ?? null);
  const [index, setIndex] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const moment = moments[index];
  const { onDone } = props;
  const empty = moments.length === 0;

  useEffect(() => {
    if (empty) onDone();
  }, [empty, onDone]);

  useEffect(() => {
    button.current?.focus();
  }, [index]);

  if (!moment) return null;
  const last = index === moments.length - 1;
  const advance = () => (last ? onDone() : setIndex(index + 1));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 motion-safe:animate-[fade-in_200ms_ease-out]"
      onKeyDown={(e) => e.key === "Escape" && advance()}
    >
      <div
        key={moment.key}
        role="dialog"
        aria-modal="true"
        aria-labelledby="moment-title"
        aria-describedby="moment-detail"
        className="moment-card flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border-2 border-accent bg-surface px-6 py-8 text-center shadow-2xl motion-safe:animate-[moment-pop_450ms_cubic-bezier(0.2,0.9,0.3,1.3)]"
      >
        <span aria-hidden className={`${moment.big ? "text-6xl" : "text-5xl"} motion-safe:animate-[moment-glow_1.6s_ease-in-out_infinite]`}>
          {moment.icon}
        </span>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent">{moment.eyebrow}</p>
        <h2 id="moment-title" className={`font-display font-bold ${moment.big ? "text-4xl" : "text-2xl"}`}>
          {moment.title}
        </h2>
        <div id="moment-detail" className="flex flex-col gap-1">
          {moment.detail && <p className="text-lg font-semibold">{moment.detail}</p>}
          {moment.lines?.map((line) => (
            <p key={line} className="text-sm opacity-85">
              {line}
            </p>
          ))}
        </div>
        {moments.length > 1 && (
          <p className="text-xs opacity-60">
            {index + 1} of {moments.length}
          </p>
        )}
        <button
          ref={button}
          type="button"
          onClick={advance}
          className="mt-2 w-full rounded-lg bg-foreground px-5 py-3 font-semibold text-background"
        >
          {last ? "Onward" : "Continue"}
        </button>
      </div>
    </div>
  );
}
