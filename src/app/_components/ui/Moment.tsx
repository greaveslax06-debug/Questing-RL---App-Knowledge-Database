import type { KeyboardEvent, ReactNode, Ref } from "react";
import { Button, type ButtonVariant } from "./Button";
import { cx } from "./cx";

export type MomentContent = {
  icon: string;
  eyebrow: string;
  title: string;
  detail?: string;
  lines?: string[];
  /** Level-ups get a bigger icon and title. */
  big?: boolean;
};

/** A card over a dimmed screen, for something that comes before anything else. It scrolls when it's tall. */
export function DialogCard({
  ref,
  labelledBy,
  describedBy,
  children,
}: {
  ref?: Ref<HTMLDivElement>;
  labelledBy: string;
  describedBy: string;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 motion-safe:animate-fade-in">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className="flex max-h-full w-full max-w-sm flex-col items-center gap-3 overflow-y-auto rounded-2xl border-2 border-accent bg-surface px-6 py-6 text-center shadow-2xl outline-none motion-safe:animate-moment-pop"
      >
        {children}
      </div>
    </div>
  );
}

/**
 * One moment: a celebration card over a dimmed screen, with one button to move on.
 * Moments.tsx decides which moments to show and in what order.
 */
export function MomentDialog({
  moment,
  momentKey,
  counter,
  actionLabel,
  actionVariant,
  onAction,
  buttonRef,
  children,
}: {
  moment: MomentContent;
  /** Changes for each moment, so the card pops in again while the dimmed screen stays. */
  momentKey: string;
  /** "2 of 3" when there are several. */
  counter?: string;
  actionLabel: string;
  /** "secondary" when the button only puts the dialog away. */
  actionVariant?: ButtonVariant;
  onAction: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  /** Something to answer, between the text and the button. */
  children?: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4 motion-safe:animate-fade-in"
      onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && onAction()}
    >
      <div
        key={momentKey}
        role="dialog"
        aria-modal="true"
        aria-labelledby="moment-title"
        aria-describedby="moment-detail"
        className="flex max-h-full w-full max-w-sm flex-col items-center gap-3 overflow-y-auto rounded-2xl border-2 border-accent bg-surface px-6 py-8 text-center shadow-2xl motion-safe:animate-moment-pop"
      >
        <span aria-hidden className={cx(moment.big ? "text-6xl" : "text-5xl", "motion-safe:animate-moment-glow")}>
          {moment.icon}
        </span>
        <p className="text-xs font-semibold uppercase tracking-eyebrow text-accent">{moment.eyebrow}</p>
        <h2 id="moment-title" className={cx("font-display font-bold", moment.big ? "text-4xl" : "text-2xl")}>
          {moment.title}
        </h2>
        <div id="moment-detail" className="flex flex-col gap-1">
          {moment.detail && <p className="text-lg font-semibold">{moment.detail}</p>}
          {moment.lines?.map((line) => (
            <p key={line} className="text-sm opacity-85">
              {line}
            </p>
          ))}
        </div>
        {children}
        {counter && <p className="text-xs opacity-60">{counter}</p>}
        <Button ref={buttonRef} variant={actionVariant} size="lg" onClick={onAction} className="mt-2 w-full">
          {actionLabel}
        </Button>
      </div>
    </div>
  );
}
