import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cx } from "./cx";

export type PanelTone = "accent" | "open" | "plain";

const TONES: Record<PanelTone, string> = {
  // Something waiting for the player: the fresh quests question, a quest or skill prompt.
  accent: "border border-accent/40 bg-accent/10",
  // An open slot to fill: a bold dashed accent edge that stands out from filled ones.
  open: "border-2 border-dashed border-accent bg-accent/15 shadow-md",
  // A form opened in place: settings, filling a skill slot, logging an activity.
  plain: "border border-current/30",
};

/** An outlined area that groups a form or a prompt. */
export function Panel({
  as = "div",
  tone = "plain",
  padding = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: "div" | "section"; tone?: PanelTone; padding?: "md" | "lg" }) {
  const Tag = as as ElementType;
  return <Tag className={cx("rounded-lg", TONES[tone], padding === "md" ? "p-3" : "p-4", className)} {...props} />;
}
