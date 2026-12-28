import type { ReactNode } from "react";
import { activityBaseName, formatAmount, formatProgress, withRelated } from "@/lib/format";
import type { DayRecapView, FocusOutcome, OpenDay } from "@/lib/types";
import { effectIcon } from "./Effects";
import { Card, ProgressBar, InlineIcon, type GameIconName } from "./ui";

// The day recap (docs/LOGOUT_RITUAL.md, MVP: End the Day): what the day has added up to so
// far, above "What else did you do today?". Everything in it comes from the server, so it
// grows as the player logs more.

const FOCUS_NOTES: Record<FocusOutcome, { today: string; before: string }> = {
  FINISHED: { today: "Finished", before: "Finished" },
  MOVED: { today: "Moved forward", before: "Moved forward" },
  RESTING: { today: "Resting today", before: "Rested that day" },
  NOT_STARTED: { today: "Not started yet", before: "Not started yet" },
};

/** One of the day's focus quests: how it went, and how far along it is. */
function FocusRow({ quest: q, isToday }: { quest: DayRecapView["focus"][number]; isToday: boolean }) {
  const part = q.partOfSession;
  return (
    <RecapRow
      title={q.activityName}
      noteIcon={q.outcome === "FINISHED" ? "check" : undefined}
      value={q.outcome === "MOVED" || q.outcome === "RESTING" ? formatProgress(q.progress, q.target, q.unit) : undefined}
      note={[
        FOCUS_NOTES[q.outcome][isToday ? "today" : "before"],
        part && q.outcome === "MOVED" ? `${formatProgress(part.amount, part.of, part.unit)} toward a session` : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

/** `children` is the list of the day's logs, left out when there are none. */
export function DayRecap({ day, isToday, children }: { day: OpenDay; isToday: boolean; children: ReactNode }) {
  const { xpEarned, focus, questsCompleted, questsMoved, achievements, effects } = day.recap;
  const word = isToday ? "today" : "that day";
  const hasLogs = day.logs.length > 0;
  const isEmpty = !hasLogs && xpEarned === 0 && questsCompleted.length + questsMoved.length + achievements.length === 0;

  return (
    <section aria-labelledby="day-recap" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="day-recap" className="text-xl font-semibold">
          {isToday ? "Today so far" : "The day so far"}
        </h2>
        {!isEmpty && <span className="shrink-0 font-semibold text-accent">{xpEarned} XP earned</span>}
      </div>

      {isEmpty && (
        <p className="text-sm text-quiet">
          Nothing is written for {word} yet. Anything you add below joins your chronicle.
        </p>
      )}

      {focus.length > 0 && (
        <RecapGroup title={isToday ? "Today's focus" : "The day's focus"}>
          {focus.map((q) => (
            <FocusRow key={q.id} quest={q} isToday={isToday} />
          ))}
        </RecapGroup>
      )}

      {questsCompleted.length + questsMoved.length > 0 && (
        <RecapGroup title="Quests">
          {questsCompleted.map((q) => (
            <RecapRow
              key={q.id}
              title={q.activityName}
              value={`+${q.xpPaid} XP`}
              noteIcon="scroll"
              note={["Quest complete", withRelated(q.related)].filter(Boolean).join(" ")}
            />
          ))}
          {questsMoved.map((q) => {
            const reached = formatProgress(q.progress, q.targetAmount, q.unit);
            return (
              <RecapRow
                key={q.id}
                title={q.activityName}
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
              titleIcon={effectIcon(e.kind)}
              title={e.name}
              note={e.kind === "BUFF" ? e.does : `${e.does}, all of the next day`}
            />
          ))}
        </RecapGroup>
      )}

      {achievements.length > 0 && (
        <RecapGroup title="Achievements">
          {achievements.map((a) => (
            <RecapRow
              key={a.code}
              title={a.title}
              value={a.xpReward > 0 ? `+${a.xpReward} XP` : undefined}
              noteIcon="trophy"
              note="Unlocked"
            />
          ))}
        </RecapGroup>
      )}
    </section>
  );
}

function RecapGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">{children}</ul>
    </div>
  );
}

function RecapRow(props: {
  titleIcon?: GameIconName;
  title: string;
  value?: string;
  noteIcon?: GameIconName;
  note?: string;
  children?: ReactNode;
}) {
  return (
    <Card as="li" padding="sm" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">
          {props.titleIcon && <InlineIcon name={props.titleIcon} className="text-accent" />}
          {props.title}
        </span>
        {props.value && <span className="shrink-0 text-sm">{props.value}</span>}
      </div>
      {props.children}
      {props.note && (
        <p className="text-xs text-quiet">
          {props.noteIcon && <InlineIcon name={props.noteIcon} className="text-accent" />}
          {props.note}
        </p>
      )}
    </Card>
  );
}
