import type { ComponentPropsWithoutRef, ElementType } from "react";
import type { QuestRarity } from "@/lib/types";
import { cx } from "./cx";

type CardTag = "div" | "article" | "li" | "fieldset" | "details";

/** A Common quest keeps the plain edge. */
const EDGES: Record<QuestRarity, string> = {
  COMMON: "border border-current/20",
  UNCOMMON: "border-2 border-rarity-uncommon",
  RARE: "border-2 border-rarity-rare",
  EPIC: "border-2 border-rarity-epic",
};

/**
 * A raised parchment card: quests, quest cards, skills, logs. `flat` drops the shadow;
 * `padding="sm"` is the tighter padding for lists and notes. `rarity` gives a quest its color's edge.
 */
export function Card({
  as = "div",
  flat = false,
  padding = "md",
  rarity = "COMMON",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: CardTag; flat?: boolean; padding?: "sm" | "md"; rarity?: QuestRarity }) {
  const Tag = as as ElementType;
  return (
    <Tag
      className={cx(
        "rounded-lg bg-surface",
        EDGES[rarity],
        padding === "md" ? "p-3" : "px-3 py-2",
        !flat && "shadow-sm",
        className,
      )}
      {...props}
    />
  );
}
