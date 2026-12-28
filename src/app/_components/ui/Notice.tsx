import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./cx";

/**
 * A message box. `accent` for errors, warnings and good news (always gentle); `plain`
 * for neutral information. Use role="alert" for errors, role="status" for the rest.
 */
export function Notice({
  tone = "accent",
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { tone?: "accent" | "plain" }) {
  return (
    <div
      className={cx(
        "rounded-lg border-2 px-4 py-3 text-sm",
        tone === "accent" ? "border-frame chosen" : "border-frame-inner bg-row",
        className,
      )}
      {...props}
    />
  );
}

/** An error message: an accent notice with role="alert". Renders nothing without a message. */
export function ErrorNotice({ children }: { children: ReactNode }) {
  if (children === null || children === undefined || children === false) return null;
  return <Notice role="alert">{children}</Notice>;
}
