import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import type { QuestRarity } from "@/lib/types";
import { cx } from "./cx";
import { ChevronIcon } from "./icons";

type CardTag = "div" | "article" | "li" | "fieldset" | "details";

/** A Common quest keeps the gold frame. */
const EDGES: Record<QuestRarity, string> = {
  COMMON: "",
  UNCOMMON: "edge-uncommon",
  RARE: "edge-rare",
  EPIC: "edge-epic",
};

const PADDING = { none: "", sm: "py-2", md: "py-3" };

/**
 * One entry on a page: a skill, a log, a group of settings. A thin gold line under it keeps it apart
 * from the next. `padding="sm"` is tighter, for long lists, and "none" is for one that's all one button.
 */
export function Card({
  as = "div",
  padding = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { as?: CardTag; padding?: "none" | "sm" | "md" }) {
  const Tag = as as ElementType;
  return <Tag className={cx("border-b border-frame-inner", PADDING[padding], className)} {...props} />;
}

/** The part of a `<Card as="details" className="group">` that always shows. Its arrow turns when it's open. */
export function CardSummary({ children }: { children: ReactNode }) {
  return (
    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
      <span>{children}</span>
      <ChevronIcon className="size-4 text-quiet group-open:rotate-180" />
    </summary>
  );
}

/** A framed box, for the choices in a dialog. `rarity` gives a quest its color's edge. */
export function FramedCard({
  rarity = "COMMON",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { rarity?: QuestRarity }) {
  return <div className={cx("frame bg-surface p-4", EDGES[rarity], className)} {...props} />;
}
