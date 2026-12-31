import Image from "next/image";
import type { KeyboardEvent, ReactNode, Ref } from "react";
import { figureSrc, type Avatar, type AvatarLook } from "@/lib/avatars";
import { Button } from "./Button";
import { cx } from "./cx";

/**
 * A full screen for the big moments (R11.4): the avatar on the summit at dawn, with a panel below it
 * and one button. The panel scrolls when it's long, and the button stays in view. A level-up is
 * `big`. Moments.tsx decides what's shown.
 */
export function RewardScreen({
  momentKey,
  title,
  subtitle,
  big = false,
  avatar,
  look,
  actionLabel,
  onAction,
  buttonRef,
  children,
}: {
  /** Changes for each moment, so the bars and the avatar arrive again. */
  momentKey: string;
  title: string;
  /** What the title is about, right under it. */
  subtitle: ReactNode;
  big?: boolean;
  /** Null for a character who hasn't picked one yet. */
  avatar: Avatar | null;
  look: AvatarLook;
  actionLabel: string;
  onAction: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-background motion-safe:animate-fade-in"
      onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && onAction()}
    >
      <div
        key={momentKey}
        role="dialog"
        aria-modal="true"
        aria-labelledby="moment-title"
        aria-describedby="moment-detail"
        className="mx-auto flex h-full max-w-md flex-col overflow-hidden pb-safe clear-of-song"
      >
        <div className="relative min-h-0 flex-1 bg-dawn @container-size/sky">
          <Image
            src="/scenes/summit-dawn.svg"
            alt=""
            width={390}
            height={560}
            loading="eager"
            className="absolute inset-x-0 bottom-0 h-auto w-full summit"
          />
          {/* Without room above the sunrise, the night sky comes down behind the words. */}
          <div className="absolute inset-x-0 top-0 hidden h-44 bg-linear-to-b from-dawn via-dawn/85 via-60% to-transparent low-sky:block short:h-40" />
          <div className="relative flex h-full flex-col items-center gap-1 px-3 pt-6 text-center short:gap-0 short:pt-3">
            <h2
              id="moment-title"
              className={cx(
                "font-display font-bold text-carved motion-safe:animate-moment-pop",
                big ? "text-6xl short:text-4xl" : "text-5xl short:text-4xl",
              )}
            >
              {title}
            </h2>
            <div className="flex flex-col items-center gap-1 text-on-dawn">{subtitle}</div>
            <div className="flex min-h-0 w-full flex-1 flex-col justify-end on-summit">
              {avatar && (
                <div className={cx("relative h-full w-full motion-safe:animate-moment-pop", big ? "max-h-76" : "max-h-64")}>
                  <Image
                    src={figureSrc(avatar, look)}
                    alt=""
                    fill
                    unoptimized
                    loading="eager"
                    className="object-contain object-bottom"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="relative mx-3 mb-4 flex max-h-reward-panel shrink-0 flex-col gap-4 rounded-lg frame sheet p-4">
          <div id="moment-detail" className="-mr-2 flex min-h-0 flex-col gap-4 overflow-y-auto pr-2">
            {children}
          </div>
          <Button ref={buttonRef} size="lg" onClick={onAction} className="w-full shrink-0">
            {actionLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
