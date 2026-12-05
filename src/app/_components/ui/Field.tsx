import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

/** A text, number, search or time input. `size="sm"` is the compact one used inside a list row. */
export function Input({
  size = "md",
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "size"> & { size?: "sm" | "md" }) {
  return (
    <input
      className={cx(
        "border border-current/30 bg-transparent",
        size === "md" ? "rounded-lg px-3 py-2" : "rounded-md px-2 py-1",
        className,
      )}
      {...props}
    />
  );
}

/** A drop-down list. Its background is solid so the open list stays readable. */
export function Select({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cx("rounded-lg border border-current/30 bg-background px-3 py-2", className)} {...props} />;
}
