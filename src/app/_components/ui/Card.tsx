import type { ComponentPropsWithoutRef, ElementType } from "react";
import { cx } from "./cx";

type CardTag = "div" | "article" | "li" | "fieldset" | "details";

/**
 * A raised parchment card: quests, quest cards, skills, logs. `flat` drops the shadow;
 * `padding="sm"` is the tighter padding for lists and notes.
 */
export function Card({
  as = "div",
  flat = false,
  padding = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: CardTag; flat?: boolean; padding?: "sm" | "md" }) {
  const Tag = as as ElementType;
  return (
    <Tag
      className={cx(
        "rounded-lg border border-current/20 bg-surface",
        padding === "md" ? "p-3" : "px-3 py-2",
        !flat && "shadow-sm",
        className,
      )}
      {...props}
    />
  );
}
