import { shownName } from "@/lib/activities";
import { formatAmount } from "@/lib/format";
import type { ActivityOption, LogView } from "@/lib/types";
import { LogCard } from "./LogCard";
import { ActivityIcon, Button, Card } from "./ui";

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
        <Card as="li" flat padding="sm" key={e.key} className="flex items-center gap-3">
          <ActivityIcon art={e.activity} />
          <span className="min-w-0 flex-1">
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

/** Logs on a closed day, which can't be changed. Not every one of these has a time the player gave. */
export function LogSummary({ logs }: { logs: readonly LogView[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {logs.map((l) => (
        <LogCard key={l.id} log={l} showTime={false} />
      ))}
    </ul>
  );
}
