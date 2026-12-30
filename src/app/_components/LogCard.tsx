import { formatClock, formatPoints, logLine } from "@/lib/format";
import { paidLessLines } from "@/lib/paidLess";
import type { LogAttributeView, LogView } from "@/lib/types";
import { ActivityBadge, AttributeIcon, Card, GameIcon, ProgressBar, Reason, attributeBarTone, cx, toneClass } from "./ui";

// Logged activities as cards (R11.2): what each one built, and no XP. The day's XP from logs shows
// once, beside the heading, with why any of them paid less.

/** The heading over a day's logs, with their XP. Without `xp`, it's only a heading. */
export function LogsHeading(props: {
  title: string;
  /** What the logs gave together, from the server. */
  xp?: number;
  logs: readonly LogView[];
  isToday: boolean;
  /** Whether the day's logs count toward quests, which a filled-in day's don't. */
  forQuests?: boolean;
  /** Inside the day recap, where the title is a smaller heading. */
  inRecap?: boolean;
}) {
  const Heading = props.inRecap ? "h3" : "h2";
  const lines = props.xp === undefined ? [] : paidLessLines(props.logs, { isToday: props.isToday, forQuests: props.forQuests ?? true });
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <Heading className={cx("min-w-0 font-semibold", props.inRecap ? "text-lg" : "text-2xl")}>{props.title}</Heading>
        {props.xp !== undefined && props.logs.length > 0 && (
          <p
            className={cx(
              "shrink-0 font-display font-bold text-gain-glow motion-safe:animate-gain-glow",
              props.inRecap ? "text-xl" : "text-3xl",
            )}
          >
            <span className="sr-only">Your logs gave </span>+{props.xp} XP
          </p>
        )}
      </div>
      {lines.map(({ line, why }) => (
        <Reason key={line} why={why} className="text-sm text-quiet">
          {line}
        </Reason>
      ))}
    </div>
  );
}

/** One log. With `onEdit`, a tap on the card opens it for editing. */
export function LogCard({ log, showTime = true, onEdit }: { log: LogView; showTime?: boolean; onEdit?: () => void }) {
  const content = (
    <>
      <ActivityBadge art={log.art} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 text-lg font-semibold leading-snug">{logLine(log)}</span>
          {showTime && <span className="shrink-0 text-sm text-quiet">{formatClock(log.doneAt)}</span>}
        </span>
        {log.attribute && <Built attribute={log.art.attribute} gain={log.attribute} />}
        {log.masteryUp && (
          <span className="flex items-center gap-2 font-semibold text-accent">
            <GameIcon name="crown" className="size-5" />
            {log.masteryUp.restored ? `${log.skillName} is back to Mastery ${log.masteryUp.to}` : `${log.skillName} mastery up`}
          </span>
        )}
      </span>
    </>
  );
  const layout = "flex w-full items-center gap-3 p-3 text-left";
  return (
    <Card as="li" padding="none">
      {onEdit ? (
        <button type="button" onClick={onEdit} className={cx(layout, "rounded-lg transition hover:brightness-125")}>
          <span className="sr-only">Edit</span>
          {content}
        </button>
      ) : (
        <div className={layout}>{content}</div>
      )}
    </Card>
  );
}

/** "Dexterity +1.2", and the attribute's bar as the log left it, with what it added in cream. */
function Built({ attribute, gain }: { attribute: string; gain: LogAttributeView }) {
  const { name, added, pointsIntoLevel, pointsForNextLevel, newInLevel } = gain;
  const percentOf = (points: number) => (pointsForNextLevel === null ? 0 : (points / pointsForNextLevel) * 100);
  return (
    <>
      <span className={cx("flex items-center gap-2 text-tone", toneClass(attribute), added > 0 && "font-semibold")}>
        <AttributeIcon attribute={attribute} />
        {added > 0 ? `${name} +${formatPoints(added)}` : `${name} has done enough for the day`}
      </span>
      <ProgressBar
        label={`${name} after this`}
        value={pointsIntoLevel}
        max={pointsForNextLevel ?? pointsIntoLevel}
        percent={pointsForNextLevel === null ? 100 : percentOf(pointsIntoLevel)}
        newPercent={percentOf(newInLevel)}
        tone={attributeBarTone(attribute)}
      />
    </>
  );
}
