import type { ComponentProps, ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

// Buttons. `className` is for layout only (flex-1, w-full, self-start, text size on link
// buttons); the look comes from the variant and size.

export type ButtonVariant = "hero" | "primary" | "secondary" | "link" | "quietLink";
export type ButtonSize = "xl" | "lg" | "md" | "sm" | "xs";

const VARIANTS: Record<ButtonVariant, string> = {
  // The one main action on a screen (Log an activity): accent-filled, raised, glowing on hover.
  hero: "bg-accent font-display font-bold tracking-heading text-background shadow-lg ring-2 ring-accent/30 ring-offset-2 ring-offset-background transition hover:shadow-xl hover:brightness-110 active:translate-y-px disabled:opacity-40",
  primary: "bg-foreground font-semibold text-background disabled:opacity-40",
  secondary: "border border-current/40 disabled:opacity-40",
  link: "underline opacity-80 hover:opacity-100 disabled:opacity-40",
  quietLink: "underline opacity-70 hover:opacity-100 disabled:opacity-40",
};

const SIZES: Record<ButtonSize, string> = {
  xl: "rounded-2xl px-6 py-5 text-xl",
  lg: "rounded-lg px-5 py-3 font-semibold",
  md: "rounded-md px-4 py-2",
  sm: "rounded-md px-3 py-1.5 text-sm",
  xs: "rounded-md px-3 py-1 text-sm",
};

/** The classes for a button look, for links styled as buttons. Link variants have no size. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  const isLink = variant === "link" || variant === "quietLink";
  return cx(!isLink && SIZES[size], VARIANTS[variant], className);
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

/** A round button that's only an icon. `label` says what it does. */
export function IconButton({
  label,
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"button">, "type" | "aria-label" | "title"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "flex size-11 items-center justify-center rounded-full text-accent hover:bg-accent/15 disabled:text-current disabled:opacity-30",
        className,
      )}
      {...props}
    />
  );
}

/** A full-width row in a list of choices (search results, a category's activities). */
export function RowButton({ className, ...props }: Omit<ComponentPropsWithoutRef<"button">, "type">) {
  return (
    <button
      type="button"
      className={cx(
        "flex w-full items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-left hover:bg-current/5",
        className,
      )}
      {...props}
    />
  );
}

/** One of a set of choices (Keep or Swap): filled when chosen. */
export function ToggleButton({
  selected,
  className,
  ...props
}: Omit<ComponentPropsWithoutRef<"button">, "type"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "rounded-md border px-3 py-1.5 text-sm font-semibold",
        selected ? "border-foreground bg-foreground text-background" : "border-current/40",
        className,
      )}
      {...props}
    />
  );
}
