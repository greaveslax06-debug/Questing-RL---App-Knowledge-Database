import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

/** A small button in a group: quick picks and skill choices. Gold when selected. */
export function Chip({
  selected = false,
  size = "sm",
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"button">, "type"> & { selected?: boolean; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      className={cx(
        "min-h-touch min-w-touch rounded-lg border-2 px-3 font-medium disabled:opacity-40",
        size === "sm" ? "py-1 text-sm" : "py-1.5",
        selected ? "border-accent text-accent chosen" : "border-frame-inner bg-row hover:border-frame",
        className,
      )}
      {...props}
    />
  );
}
