"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./cx";

export type TabItem<Id extends string> = {
  id: Id;
  label: string;
  /** Shows a small gold dot on the tab, with this text for screen readers. */
  badge?: string;
};

const tabId = (group: string, id: string) => `${group}-tab-${id}`;
const panelId = (group: string) => `${group}-panel`;

/**
 * A row of headings, one open at a time, over the caller's TabPanel with the same `group`. One stop
 * for the Tab key: the arrow keys, Home and End move between them.
 */
export function Tabs<Id extends string>(props: {
  group: string;
  label: string;
  items: readonly TabItem<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
}) {
  const { group, items, selected, onSelect } = props;
  const buttons = useRef(new Map<Id, HTMLButtonElement>());

  function onKeyDown(e: KeyboardEvent) {
    const at = items.findIndex((t) => t.id === selected);
    const last = items.length - 1;
    const to = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    onSelect(items[to].id);
    buttons.current.get(items[to].id)?.focus();
  }

  return (
    <div role="tablist" aria-label={props.label} onKeyDown={onKeyDown} className="flex justify-between border-b border-frame-inner">
      {items.map((t) => (
        <button
          key={t.id}
          ref={(button) => {
            if (button) buttons.current.set(t.id, button);
            else buttons.current.delete(t.id);
          }}
          id={tabId(group, t.id)}
          role="tab"
          type="button"
          aria-selected={selected === t.id}
          aria-controls={panelId(group)}
          tabIndex={selected === t.id ? 0 : -1}
          onClick={() => onSelect(t.id)}
          className={cx(
            "relative -mb-px min-h-touch min-w-touch border-b-2 px-0.5 font-display text-base font-bold phone:px-1 phone:text-lg",
            selected === t.id ? "border-accent text-accent" : "border-transparent text-quiet hover:text-foreground",
          )}
        >
          {t.label}
          {t.badge && (
            <>
              <span aria-hidden="true" className="absolute -right-0.5 top-2 size-1.5 rounded-full bg-accent" />
              <span className="sr-only">, {t.badge}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}

/** What the open heading shows. */
export function TabPanel(props: { group: string; selected: string; className?: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={panelId(props.group)} aria-labelledby={tabId(props.group, props.selected)} className={props.className}>
      {props.children}
    </div>
  );
}
