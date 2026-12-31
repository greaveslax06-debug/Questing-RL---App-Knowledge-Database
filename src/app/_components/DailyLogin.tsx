"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import Image from "next/image";
import { formatGameDate } from "@/lib/format";
import { streakLength } from "@/lib/streaks";
import type { CharacterSheet, StreakView } from "@/lib/types";
import { sounds } from "./sounds";
import { Brazier, Button, InlineIcon, cx, type GameIconName } from "./ui";

// The daily login (R11.5, round-11-art/screens/daily-login.jpg; its new scene comes in R13.5): the first visit of each game day
// opens on the player's streaks. The server says when it's due and how big the fire is.

const NAMED_LOOK: Record<StreakView["unit"], { icon: GameIconName; tone: string }> = {
  day: { icon: "flame", tone: "tone-streak" },
  night: { icon: "sleep", tone: "tone-knowledge" },
  week: { icon: "gym", tone: "tone-strength" },
};

/** The big line under the fire, and the smaller one that goes with it. */
function fireWords({ fire, streak }: CharacterSheet): { title: string; line: string } {
  if (streak.count === 0) {
    return fire.stage === null
      ? { title: "Light your fire", line: "Log anything today to start a streak" }
      : { title: "Your fire is lit", line: "Day 1 counts tomorrow" };
  }
  return {
    title: streakLength(streak.count, streak.unit),
    line:
      fire.daysToGrow === null
        ? "Your flame burns at its brightest"
        : `${streakLength(fire.daysToGrow, "day")} to a brighter flame`,
  };
}

export function DailyLogin({ sheet, onBegin }: { sheet: CharacterSheet; onBegin: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  // The song starts on the tap below, so it's fetched while the player reads.
  useEffect(() => sounds.prepareSong(), []);
  const { title, line } = fireWords(sheet);
  const running = sheet.namedStreaks.filter((s) => s.count > 0);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-title"
      aria-describedby="login-streaks"
      onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && onBegin()}
      className="fixed inset-0 z-50 overflow-y-auto bg-bar motion-safe:animate-fade-in"
    >
      <div className="mx-auto flex h-full max-w-md flex-col pb-safe">
        <div className="relative min-h-64 flex-1 overflow-hidden bg-night @container-size/sky">
          <Image
            src="/scenes/guild-hall-night.svg"
            alt=""
            width={390}
            height={560}
            loading="eager"
            className="absolute inset-x-0 bottom-0 h-auto w-full"
          />
          {/* Without room above the hall, the night sky comes down behind the words. */}
          <div className="absolute inset-x-0 top-0 hidden h-44 bg-linear-to-b from-night via-night/85 via-70% to-transparent low-sky:block" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-bar from-20% to-transparent" />
          <div className="absolute inset-0 flex flex-col items-center gap-3 px-3 pt-9 low-sky:gap-1 low-sky:pt-4">
            <div className="text-center">
              <h2 id="login-title" className="text-balance break-words font-display text-3xl font-bold text-carved phone:text-4xl">
                Welcome back, {sheet.name}
              </h2>
              <p className="mt-1 text-on-dawn">{formatGameDate(sheet.gameDate)}</p>
            </div>
            <div className="flex min-h-0 w-full flex-1 items-end justify-center">
              <Brazier stage={sheet.fire.stage} />
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-4 px-3 pb-6 pt-3 phone:px-5">
          <div id="login-streaks" className="flex flex-col gap-4">
            <div className="text-center">
              <p className={cx("font-display text-5xl font-bold text-accent phone:text-6xl", sheet.fire.stage !== null && "text-firelight")}>
                {title}
              </p>
              <p className="mt-1">{line}</p>
            </div>
            {running.length > 0 && (
              <ul className={cx("grid gap-3", running.length > 1 && "grid-cols-2")}>
                {running.map((streak) => (
                  <li key={streak.name} className={cx("rounded-lg frame bg-surface p-2 phone:p-3", NAMED_LOOK[streak.unit].tone)}>
                    <p className="text-sm font-semibold text-tone">
                      <InlineIcon name={NAMED_LOOK[streak.unit].icon} />
                      {streak.name}
                    </p>
                    <p className="font-display text-2xl font-bold">{streakLength(streak.count, streak.unit)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Button ref={button} size="lg" onClick={onBegin} className="w-full">
            Begin the day
          </Button>
        </div>
      </div>
    </div>
  );
}
