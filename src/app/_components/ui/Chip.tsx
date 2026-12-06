import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

/** A rounded pill button: quick picks and skill choices. Filled when selected. */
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
        "rounded-full border px-3 text-sm disabled:opacity-40",
        size === "sm" ? "py-1" : "py-1.5",
        selected ? "border-foreground bg-foreground text-background" : "border-current/30 hover:border-current/70",
        className,
      )}
      {...props}
    />
  );
}
