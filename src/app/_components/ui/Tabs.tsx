import { cx } from "./cx";

export type TabItem<Id extends string> = {
  id: Id;
  label: string;
  /** Shows a small accent dot on the tab, with this text for screen readers. */
  badge?: string;
};

/** A row of tabs. The caller renders the selected panel in a role="tabpanel" element. */
export function Tabs<Id extends string>(props: {
  label: string;
  items: readonly TabItem<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
}) {
  return (
    <nav
      role="tablist"
      aria-label={props.label}
      className="grid gap-1 rounded-lg border border-frame-inner bg-row p-1"
      style={{ gridTemplateColumns: `repeat(${props.items.length}, minmax(0, 1fr))` }}
    >
      {props.items.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={props.selected === t.id}
          onClick={() => props.onSelect(t.id)}
          className={cx(
            "relative min-h-touch rounded-md px-1 py-2 text-xs font-semibold phone:text-sm",
            props.selected === t.id ? "text-accent chosen" : "text-quiet hover:text-foreground",
          )}
        >
          {t.label}
          {t.badge && <span aria-label={t.badge} className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent" />}
        </button>
      ))}
    </nav>
  );
}
