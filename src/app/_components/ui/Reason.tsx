"use client";

import { useId, useState, type ReactNode } from "react";
import { cx } from "./cx";
import { ChevronIcon } from "./icons";

/**
 * A short line with its reason behind a tap (docs/IMPLEMENTATION_SPEC.md, R11.6). The whole line is
 * the button, so it works with touch, a keyboard and a screen reader. Never put one inside another
 * button, a link or a <summary>. `className` sets the text's size and color, and `centered` its place.
 */
export function Reason(props: { children: ReactNode; why: ReactNode; centered?: boolean; className?: string }) {
  const { centered = false } = props;
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={cx("flex min-w-0 flex-col", centered ? "items-center text-center" : "items-start text-left", props.className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cx("min-h-touch min-w-touch", centered ? "text-center" : "text-left")}
      >
        <span className="underline decoration-dotted underline-offset-4">{props.children}</span>
        {/* Keeps the arrow beside the last word when the line wraps. */}
        <span className="whitespace-nowrap">
          &nbsp;
          <ChevronIcon className={cx("inline-block size-4 align-text-bottom transition-transform", open && "rotate-180")} />
        </span>
      </button>
      <p id={id} hidden={!open} className="pb-1">
        {props.why}
      </p>
    </div>
  );
}
