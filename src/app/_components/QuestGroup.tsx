"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronIcon, cx } from "./ui";

/** One quest's row. */
export const QUEST_ROW = "flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5";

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
    <section className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 flex-1 text-xl font-bold">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((o) => !o)}
            className="flex min-h-touch w-full items-center gap-2 text-left"
          >
            {props.title}
            <ChevronIcon className={cx("size-4 text-quiet", !open && "-rotate-90")} />
          </button>
        </h2>
        {props.action}
      </div>
      {/* The rows reach a little past the text on both sides, so a chosen one's light frames it. */}
      <ul id={id} hidden={!open} className={cx("-mx-2 flex-col", open && "flex")}>
        {props.children}
      </ul>
    </section>
  );
}
