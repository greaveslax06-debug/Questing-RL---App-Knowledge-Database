import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cx } from "./cx";

/**
 * A part of a page that stands apart. `accent` is a box for something that waits for the player: an
 * open slot, the fresh quests question. `plain` is a form or some details opened in place, between two
 * thin lines. At the end of a card, the card's own line closes it.
 */
export function Panel({
  as = "div",
  tone = "plain",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: "div" | "section"; tone?: "accent" | "plain" }) {
  const Tag = as as ElementType;
  return <Tag className={cx(tone === "accent" ? "px-3 py-3 frame-lit phone:px-4" : "border-y border-frame-inner py-4 last:border-b-0 last:pb-1", className)} {...props} />;
}
