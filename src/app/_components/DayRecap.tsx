import type { ReactNode } from "react";
import { activityBaseName, formatAmount, formatProgress, nameBesideAmount, withRelated } from "@/lib/format";
import type { OpenDay } from "@/lib/types";
import { effectIcon } from "./Effects";
import { Card, ProgressBar } from "./ui";

// The day recap (docs/LOGOUT_RITUAL.md, MVP: End the Day): what the day has added up to so
// far, above "What else did you do today?". Everything in it comes from the server, so it
// grows as the player logs more.

/** `children` is the list of the day's logs, left out when there are none. */
export function DayRecap({ day, isToday, children }: { day: OpenDay; isToday: boolean; children: ReactNode }) {
  const { xpEarned, questsCompleted, questsMoved, achievements, effects } = day.recap;
  const word = isToday ? "today" : "that day";
  const hasLogs = day.logs.length > 0;
  const isEmpty = !hasLogs && xpEarned === 0 && questsCompleted.length + questsMoved.length + achievements.length === 0;

  return (
    <section aria-labelledby="day-recap" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="day-recap" className="text-lg font-semibold">
          {isToday ? "Today so far" : "The day so far"}
        </h2>
        {!isEmpty && <span className="shrink-0 font-semibold text-accent">{xpEarned} XP earned</span>}
      </div>

      {isEmpty && (
        <p className="text-sm opacity-70">
          Nothing is written for {word} yet. Anything you add below joins your chronicle.
        </p>
      )}

      {questsCompleted.length + questsMoved.length > 0 && (
        <RecapGroup title="Quests">
          {questsCompleted.map((q) => (
            <RecapRow key={q.id} title={q.activityName} value={`+${q.xpPaid} XP`} note={["📜 Quest complete", withRelated(q.related)].filter(Boolean).join(" ")} />
          ))}
          {questsMoved.map((q) => {
            const reached = formatProgress(q.progress, q.targetAmount, q.unit);
            return (
              <RecapRow
                key={q.id}
                title={nameBesideAmount(q.activityName, q.unit)}
                value={reached}
                note={
                  [
                    q.partOf && `For your ${activityBaseName(q.partOf)} quest`,
                    q.movedBy < q.progress && `+${formatAmount(q.movedBy, q.unit)} ${word}`,
                  ]
                    .filter(Boolean)
                    .join(" · ") || undefined
                }
              >
                <ProgressBar
                  label={`${q.activityName} quest progress`}
                  value={q.progress}
                  max={q.targetAmount}
                  percent={q.targetAmount > 0 ? (q.progress / q.targetAmount) * 100 : 0}
                  valueText={reached}
                  slim
                />
              </RecapRow>
            );
          })}
        </RecapGroup>
      )}

      {hasLogs && children}

      {effects.length > 0 && (
        <RecapGroup title="Buffs and debuffs">
          {effects.map((e) => (
            <RecapRow
              key={e.name}
              title={`${effectIcon(e.kind)} ${e.name}`}
              note={e.kind === "BUFF" ? e.does : `${e.does}, all of the next day`}
            />
          ))}
        </RecapGroup>
      )}

      {achievements.length > 0 && (
        <RecapGroup title="Achievements">
          {achievements.map((a) => (
            <RecapRow key={a.code} title={a.title} value={a.xpReward > 0 ? `+${a.xpReward} XP` : undefined} note="🏆 Unlocked" />
          ))}
        </RecapGroup>
      )}
    </section>
  );
}

function RecapGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">{children}</ul>
    </div>
  );
}

function RecapRow(props: { title: string; value?: string; note?: string; children?: ReactNode }) {
  return (
    <Card as="li" padding="sm" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{props.title}</span>
        {props.value && <span className="shrink-0 text-sm">{props.value}</span>}
      </div>
      {props.children}
      {props.note && <p className="text-xs opacity-70">{props.note}</p>}
    </Card>
  );
}
