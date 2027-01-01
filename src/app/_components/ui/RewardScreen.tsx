"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { figureSrc, type Avatar, type AvatarLook } from "@/lib/avatars";
import { LEVEL_TIMING, PICTURES_WAIT, QUEST_TIMING } from "@/lib/rewardTiming";
import { Button } from "./Button";
import { cx } from "./cx";
import { PageBorder } from "./Page";

// The full screens of the big moments (R13.3): a finished quest as a framed picture on the page, and a
// level-up that fills it. The avatar is a picture of its own in front of the scene. What each shows comes
// from RewardScreens.tsx, and when from lib/rewardTiming.ts.

const DUSK = "/scenes/summit-dusk.webp";
const LIGHT = "/scenes/summit-light.webp";

type RewardProps = {
  /** Null for a character who hasn't picked one yet. */
  avatar: Avatar | null;
  look: AvatarLook;
  /** The first of the moments shown together. Only it fades in, so the app doesn't flash between two. */
  first: boolean;
  onAction: () => void;
  buttonRef?: Ref<HTMLButtonElement>;
  /** Called when the sound plays: as the seal lands, or so that its big hit comes with the burst of light. */
  onSound: () => void;
  children: ReactNode;
};

/** When something plays. Without motion it does nothing, because nothing is animated. */
export const at = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

/** Fades something in at its time. */
export function Appear({ after, className, children }: { after: number; className?: string; children: ReactNode }) {
  return (
    <div className={cx("motion-safe:animate-appear", className)} style={at(after)}>
      {children}
    </div>
  );
}

function pictureLoads(src: string): Promise<unknown> {
  const picture = new window.Image();
  picture.src = src;
  return picture.decode().catch(() => undefined);
}

/** False until the pictures are there, so nothing plays over an empty scene. Then `onSound` is called at its time. */
function useStarted(pictures: readonly string[], onSound: () => void, soundAt: number): boolean {
  const [started, setStarted] = useState(false);
  const needed = pictures.join(" ");
  useEffect(() => {
    let open = true;
    let frame = 0;
    let sound: ReturnType<typeof setTimeout> | undefined;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tooLong = new Promise((resolve) => setTimeout(resolve, PICTURES_WAIT));
    void Promise.race([Promise.all(needed.split(" ").map(pictureLoads)), tooLong]).then(() => {
      if (!open) return;
      setStarted(true);
      // From the first frame that moves, so a sound stays with what it belongs to.
      frame = requestAnimationFrame(() => {
        sound = setTimeout(onSound, still ? 0 : soundAt);
      });
    });
    return () => {
      open = false;
      cancelAnimationFrame(frame);
      clearTimeout(sound);
    };
  }, [needed, onSound, soundAt]);
  return started;
}

/** The dialog both screens share, as wide as a page. */
function Shell(props: { started: boolean; first: boolean; onAction: () => void; className: string; children: ReactNode }) {
  return (
    <div
      className={cx("fixed inset-0 z-50 bg-background", props.first && "motion-safe:animate-fade-in")}
      onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && props.onAction()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="moment-title"
        aria-describedby="moment-detail"
        className={cx("relative mx-auto h-full max-w-md overflow-hidden pb-safe clear-of-song", props.className, !props.started && "held")}
      >
        {props.children}
      </div>
    </div>
  );
}

function Picture({ src, className, style }: { src: string; className: string; style?: CSSProperties }) {
  return <Image src={src} alt="" fill unoptimized loading="eager" className={className} style={style} />;
}

/** The avatar with a soft shadow under its feet. `className` places it on the rock. */
function Figure({ avatar, look, className, style }: { avatar: Avatar; look: AvatarLook; className: string; style?: CSSProperties }) {
  return (
    <div className={cx("aspect-figure", className)} style={style}>
      <div className="feet-shadow" />
      <Picture src={figureSrc(avatar, look)} className="object-contain" />
    </div>
  );
}

/** A finished quest: its picture, stamped with the wax seal, and what it gave. */
export function QuestRewardScreen({ buttonRef, ...props }: RewardProps & { title: string; subtitle: ReactNode }) {
  const { avatar, look } = props;
  const started = useStarted(avatar ? [DUSK, figureSrc(avatar, look)] : [DUSK], props.onSound, QUEST_TIMING.sealLands);
  return (
    <Shell started={started} first={props.first} onAction={props.onAction} className="sheet">
      <div
        className="relative isolate flex h-full flex-col gap-4 px-page pb-12 pt-11 text-center motion-safe:animate-dip"
        style={at(QUEST_TIMING.sealLands)}
      >
        <PageBorder />
        <div className="flex flex-col items-center gap-1 motion-safe:animate-appear">
          <h2 id="moment-title" className="text-balance text-4xl font-bold leading-none text-gold-leaf">
            {props.title}
          </h2>
          {props.subtitle}
        </div>
        <div className="flex items-center justify-center picture-room @container-size">
          <div className="relative picture">
            <div className="absolute inset-0 overflow-hidden motion-safe:animate-brighten" style={at(QUEST_TIMING.picture)}>
              <div className="picture-scene">
                <Picture src={DUSK} className="object-cover" />
              </div>
              {avatar && <Figure avatar={avatar} look={look} className="picture-figure" />}
            </div>
            <div className="absolute inset-0 picture-frame" />
            <div className="picture-seal wax-seal motion-safe:animate-stamp" style={at(QUEST_TIMING.seal)} />
          </div>
        </div>
        <div id="moment-detail" className="-mr-3 flex min-h-0 flex-auto flex-col gap-3 pr-3 text-left scrolls-on">
          {props.children}
        </div>
        <Button ref={buttonRef} size="lg" onClick={props.onAction} className="w-full shrink-0">
          Continue
        </Button>
      </div>
    </Shell>
  );
}

// Where each ember starts, across and up from the rock, and how long after the first.
const EMBERS = [
  [18, 8, 0],
  [30, 22, 350],
  [41, 4, 900],
  [52, 30, 150],
  [60, 12, 1250],
  [68, 26, 600],
  [74, 6, 1800],
  [82, 18, 250],
  [36, 34, 1500],
  [57, 2, 2000],
] as const;

/** A level-up: the clouds break open behind the avatar, and in the burst of light the number changes, and the look if it's a new one. */
export function LevelRewardScreen({ buttonRef, ...props }: RewardProps & {
  from: number;
  to: number;
  /** The tier the level reached, at Levels 10, 20 and 30. */
  tier: string | null;
  lookBefore: AvatarLook;
  actionLabel: string;
}) {
  const { avatar, look, lookBefore } = props;
  const figures = avatar ? [figureSrc(avatar, look), figureSrc(avatar, lookBefore)] : [];
  const started = useStarted([DUSK, LIGHT, ...figures], props.onSound, LEVEL_TIMING.sound);
  const changes = avatar !== null && lookBefore !== look;
  const numberClass = "font-display text-5xl font-bold leading-none text-gold-leaf phone:text-6xl";
  return (
    <Shell started={started} first={props.first} onAction={props.onAction} className="bg-background">
      <div className="relative flex h-full flex-col pb-12">
        <div className="relative level-room @container-size/sky">
          <div className="level-scene">
            <Picture src={DUSK} className="object-cover" />
            <Picture src={LIGHT} className="object-cover motion-safe:animate-clouds" style={at(LEVEL_TIMING.clouds)} />
            <div className="level-glow motion-safe:animate-burst" style={at(LEVEL_TIMING.burst)} />
            <div className="absolute inset-0 level-dark" />
          </div>
          {/* Without room above the sun, the dark sky comes down behind the words. */}
          <div className="absolute inset-x-0 top-0 hidden h-40 bg-linear-to-b from-background via-background/75 via-60% to-transparent low-sky:block" />
          <div className="relative flex h-full flex-col items-center pt-11 text-center">
            <div className="relative">
              <h2 id="moment-title" className={cx(numberClass, "motion-safe:animate-arrive")} style={at(LEVEL_TIMING.burst)}>
                Level {props.to}
              </h2>
              <p
                aria-hidden="true"
                className={cx(numberClass, "absolute inset-0 whitespace-nowrap opacity-0 motion-safe:animate-leave")}
                style={at(LEVEL_TIMING.burst)}
              >
                Level {props.from}
              </p>
            </div>
            {props.tier && (
              <Appear after={LEVEL_TIMING.tier} className="mt-1 font-display text-2xl font-bold leading-none">
                {props.tier}
              </Appear>
            )}
            <div className="relative min-h-0 w-full flex-1">
              {avatar && changes && (
                <Figure
                  avatar={avatar}
                  look={lookBefore}
                  className="level-figure opacity-0 motion-safe:animate-leave"
                  style={at(LEVEL_TIMING.burst)}
                />
              )}
              {avatar && (
                <Figure
                  avatar={avatar}
                  look={look}
                  className={cx("level-figure", changes && "motion-safe:animate-change")}
                  style={at(LEVEL_TIMING.burst)}
                />
              )}
              {EMBERS.map(([across, up, later]) => (
                <span
                  key={across}
                  aria-hidden="true"
                  className="ember opacity-0 motion-safe:animate-ember"
                  style={{ left: `${across}%`, bottom: `${up}%`, ...at(LEVEL_TIMING.embers + later) }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute inset-0 isolate">
          <PageBorder />
        </div>
        <div id="moment-detail" className="relative flex min-h-0 flex-auto flex-col gap-4 px-page pt-6 scrolls-on">
          {props.children}
        </div>
        <div className="relative shrink-0 px-page motion-safe:animate-appear-tappable" style={at(LEVEL_TIMING.button)}>
          <Button ref={buttonRef} size="lg" onClick={props.onAction} className="w-full">
            {props.actionLabel}
          </Button>
        </div>
      </div>
    </Shell>
  );
}
