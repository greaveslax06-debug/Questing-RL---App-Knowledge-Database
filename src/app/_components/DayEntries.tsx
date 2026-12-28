import { shownName } from "@/lib/activities";
import { formatAmount, reducedXpLine } from "@/lib/format";
import type { ActivityOption, LogView } from "@/lib/types";
import { Button, Card } from "./ui";

// The lists that Missed Day Entry and finishing yesterday share: the activities added so far,
// which aren't saved yet, and what the saved ones gave.

/** An activity added to a past day, kept on the screen until everything is saved together. */
export type DayEntry = { key: number; activity: ActivityOption; amount: number; when?: string };

/** The activities added so far. Without `onRemove`, they only list what's about to be saved. */
export function EntryList(props: {
  entries: readonly DayEntry[];
  disabled?: boolean;
  onRemove?: (key: number) => void;
}) {
  const { onRemove } = props;
  return (
    <ul className="flex flex-col gap-2">
      {props.entries.map((e) => (
        <Card as="li" flat padding="sm" key={e.key} className="flex items-baseline justify-between gap-3">
          <span>
            <span className="font-semibold">{shownName(e.activity)}</span>{" "}
            <span className="text-sm text-quiet">{formatAmount(e.amount, e.activity.unit)}</span>
            {e.when && <span className="block text-xs text-quiet">{e.when}</span>}
          </span>
          {onRemove && (
            <Button
              variant="link"
              className="shrink-0 text-sm"
              disabled={props.disabled}
              aria-label={`Remove ${shownName(e.activity)}`}
              onClick={() => onRemove(e.key)}
            >
              Remove
            </Button>
          )}
        </Card>
      ))}
    </ul>
  );
}

/** Logs on a closed day, which can't be changed. */
export function LogSummary({ logs, showXp = false }: { logs: readonly LogView[]; showXp?: boolean }) {
  return (
    <ul className="flex flex-col gap-2">
      {logs.map((l) => (
        <Card as="li" key={l.id} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{l.activityName}</span>
            <span className="shrink-0 text-sm">{formatAmount(l.amount, l.unit)}</span>
          </div>
          {showXp && <p className="text-xs text-quiet">{xpText(l)}</p>}
          {showXp && l.reducedPool && <p className="text-xs text-quiet">{reducedXpLine(l.reducedPool, "log")}</p>}
        </Card>
      ))}
    </ul>
  );
}

function xpText(log: LogView): string {
  const parts = [
    log.characterXp > 0 && `+${log.characterXp} XP`,
    log.skillXp > 0 && `+${log.skillXp} ${log.skillName} mastery XP`,
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(" · ");
  if (log.reducedPool) return "No XP";
  return log.rewarded ? "No XP (that day's limit is reached)" : "No XP (2 logs of this already rewarded that day)";
}
