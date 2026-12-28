import type { ComponentPropsWithoutRef, ElementType } from "react";
import type { QuestRarity } from "@/lib/types";
import { cx } from "./cx";

type CardTag = "div" | "article" | "li" | "fieldset" | "details";

/** A Common quest keeps the gold frame. */
const EDGES: Record<QuestRarity, string> = {
  COMMON: "",
  UNCOMMON: "edge-uncommon",
  RARE: "edge-rare",
  EPIC: "edge-epic",
};

const PADDING = { none: "", sm: "px-3 py-2", md: "p-4" };

/**
 * A panel in a gold frame: skills, streaks, logs. `flat` is a plain dark row, for a long list or
 * inside another panel; `padding="sm"` is the tighter padding for lists and notes, and "none" is for a
 * card that's all one button. `rarity` gives a quest its color's edge.
 */
export function Card({
  as = "div",
  flat = false,
  padding = "md",
  rarity = "COMMON",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: CardTag; flat?: boolean; padding?: "none" | "sm" | "md"; rarity?: QuestRarity }) {
  const Tag = as as ElementType;
  return (
    <Tag
      className={cx(
        "rounded-lg",
        flat ? "border border-frame-inner bg-row" : "frame bg-surface",
        EDGES[rarity],
        PADDING[padding],
        className,
      )}
      {...props}
    />
  );
}
