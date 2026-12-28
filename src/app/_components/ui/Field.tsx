import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

const FIELD = "min-h-touch border-2 border-frame bg-row text-foreground disabled:opacity-60";

/** A text, number, search or time input. `size="sm"` is the compact one used inside a list row. */
export function Input({
  size = "md",
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "size"> & { size?: "sm" | "md" }) {
  return (
    <input
      className={cx(FIELD, "min-w-0", size === "md" ? "rounded-lg px-3 py-2" : "rounded-md px-2 py-1", className)}
      {...props}
    />
  );
}

/** A drop-down list. Its background is solid so the open list stays readable. */
export function Select({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cx(FIELD, "min-w-0 rounded-lg px-3 py-2", className)} {...props} />;
}

/** One answer of several, with its radio button. The whole line can be tapped. */
export function RadioRow({ children, ...props }: Omit<ComponentPropsWithoutRef<"input">, "type">) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center gap-3 rounded-md bg-row px-3 py-2">
      <input type="radio" className="size-5 shrink-0" {...props} />
      <span>{children}</span>
    </label>
  );
}
