import type { ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";
import { GameIcon } from "./icons";

const FIELD = "min-h-touch border border-frame text-foreground disabled:opacity-60";

/** A text, number, search or time input. `size="sm"` is the compact one used inside a list row. */
export function Input({
  size = "md",
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"input">, "size"> & { size?: "sm" | "md" }) {
  return (
    <input
      className={cx(FIELD, "min-w-0 bg-shade", size === "md" ? "rounded-lg px-3 py-2" : "rounded-md px-2 py-1", className)}
      {...props}
    />
  );
}

/** A framed search box with its magnifying glass. The whole box can be tapped. Give it an `aria-label`. */
export function SearchField({ className, ...props }: Omit<ComponentPropsWithoutRef<"input">, "type">) {
  return (
    <label className={cx("flex cursor-text items-center gap-3 rounded-lg border border-frame bg-shade px-4 py-1 focus-within:border-accent", className)}>
      <GameIcon name="search" className="size-6 text-quiet" />
      <input type="search" className="min-h-touch w-full min-w-0 bg-transparent text-lg outline-none" {...props} />
    </label>
  );
}

/** A drop-down list. Its background is solid so the open list stays readable. */
export function Select({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cx(FIELD, "min-w-0 rounded-lg bg-row px-3 py-2", className)} {...props} />;
}

/** One answer of several, with its radio button. The whole line can be tapped. */
export function RadioRow({ children, ...props }: Omit<ComponentPropsWithoutRef<"input">, "type">) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center gap-3 border-b border-frame-inner py-2">
      <input type="radio" className="size-5 shrink-0" {...props} />
      <span>{children}</span>
    </label>
  );
}
