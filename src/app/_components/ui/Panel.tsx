import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cx } from "./cx";

export type PanelTone = "accent" | "open" | "plain";

const TONES: Record<PanelTone, string> = {
  // Something waiting for the player: the fresh quests question, a quest or skill prompt.
  accent: "frame-lit bg-surface",
  // An open slot to fill: a bold dashed gold edge that stands out from filled ones.
  open: "border-2 border-dashed border-accent bg-surface",
  // A form opened in place: settings, filling a skill slot, logging an activity.
  plain: "frame bg-surface",
};

/** `sm` is for a panel of rows, which bring their own padding. */
const PADDING = { sm: "p-3", md: "p-4", lg: "p-5" };

/** An outlined area that groups a form or a prompt. */
export function Panel({
  as = "div",
  tone = "plain",
  padding = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: "div" | "section"; tone?: PanelTone; padding?: "sm" | "md" | "lg" }) {
  const Tag = as as ElementType;
  return <Tag className={cx("rounded-lg", TONES[tone], PADDING[padding], className)} {...props} />;
}
