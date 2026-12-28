"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronIcon, cx } from "./ui";

/** A named group of rows in the quest log. Its heading folds it away and opens it again. */
export function QuestGroup(props: {
  title: string;
  /** Starts folded. */
  folded?: boolean;
  /** Something beside the heading, such as a way to change the group. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!props.folded);
  const id = useId();
  return (
    <section className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 flex-1 text-xl font-bold">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-touch w-full items-center gap-2 text-left"
          >
            <ChevronIcon className={cx("size-5", !open && "-rotate-90")} />
            {props.title}
          </button>
        </h2>
        {props.action}
      </div>
      <ul id={id} hidden={!open} className={cx("flex-col gap-1", open && "flex")}>
        {props.children}
      </ul>
    </section>
  );
}
