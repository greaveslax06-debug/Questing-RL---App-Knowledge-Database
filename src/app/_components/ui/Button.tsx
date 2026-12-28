import type { ComponentProps, ComponentPropsWithoutRef } from "react";
import { cx } from "./cx";

// Buttons. `className` is for layout only (flex-1, w-full, self-start, text size on link
// buttons); the look comes from the variant and size. On parchment they take its colors, so the
// main button is wax red there. Each is at least 44 pixels tall, whatever its size.

export type ButtonVariant = "hero" | "primary" | "secondary" | "link" | "quietLink";
export type ButtonSize = "xl" | "lg" | "md" | "sm" | "xs";

const LINK = "inline-flex min-h-touch min-w-touch items-center justify-center underline underline-offset-4 transition hover:brightness-125 disabled:opacity-40";

const VARIANTS: Record<ButtonVariant, string> = {
  // The one main action on a screen (Log an activity).
  hero: "button-main font-display font-bold transition hover:brightness-110 active:translate-y-px disabled:opacity-40",
  primary: "button-main font-display font-bold transition hover:brightness-110 active:translate-y-px disabled:opacity-40",
  secondary: "frame bg-surface font-display font-bold text-accent transition hover:brightness-125 disabled:opacity-40",
  link: cx(LINK, "font-semibold text-accent"),
  quietLink: cx(LINK, "text-quiet"),
};

const SIZES: Record<ButtonSize, string> = {
  xl: "rounded-lg px-6 py-4 text-2xl",
  lg: "rounded-lg px-5 py-3 text-xl",
  md: "rounded-lg px-4 py-2 text-lg",
  sm: "rounded-lg px-3 py-1.5 text-base",
  xs: "rounded-lg px-3 py-1.5 text-base",
};

/** The classes for a button look, for links styled as buttons. Link variants have no size. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  const isLink = variant === "link" || variant === "quietLink";
  return cx(!isLink && "min-h-touch content-center leading-tight", !isLink && SIZES[size], VARIANTS[variant], className);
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
        "flex size-touch items-center justify-center rounded-full text-accent hover:bg-accent/15 disabled:text-current disabled:opacity-30",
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
        "flex min-h-touch w-full items-center justify-between gap-3 rounded-md bg-row px-3 py-2 text-left transition hover:brightness-125",
        className,
      )}
      {...props}
    />
  );
}

/** One of a set of choices (Keep or Swap): gold when chosen. */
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
        "min-h-touch min-w-touch rounded-lg border-2 px-3 py-1.5 font-semibold disabled:opacity-40",
        selected ? "border-accent text-accent chosen" : "border-frame-inner bg-row hover:border-frame",
        className,
      )}
      {...props}
    />
  );
}
