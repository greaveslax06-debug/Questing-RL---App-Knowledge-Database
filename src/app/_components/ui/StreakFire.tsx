import Image from "next/image";
import { fireSrc, type FireSize } from "@/lib/guildDoors";
import { hearthSrc } from "@/lib/guildHall";
import type { FireStage } from "@/lib/streaks";
import { cx } from "./cx";

// The main streak's fire, and the guild hall's. The server says how big the streak's is. It's only a
// picture, so the words beside it say what it shows.

const flameSrc = (stage: FireStage) => `/flames/flame-day-${String(stage).padStart(3, "0")}.svg`;

/** The small drawn flame beside the streak's count, or the logs that wait for one. */
export function StreakFlame({ stage, className }: { stage: FireStage | null; className?: string }) {
  return (
    <Image
      src={stage === null ? "/scenes/brazier-logs.svg" : flameSrc(stage)}
      alt=""
      width={140}
      height={stage === null ? 65 : 140}
      loading="eager"
      className={cx("object-contain", className)}
    />
  );
}

/** A fire that burns in a painted scene, and the light around it. `className` places it, and `later` keeps two from burning alike. */
export function MovingFire({ size, className, later = false }: { size: FireSize; className: string; later?: boolean }) {
  return (
    <div className={className}>
      <div className={cx("fire-glow", GLOWS[size])} />
      <div className={cx("moving-fire motion-safe:animate-burn", later && "burns-later")} style={{ backgroundImage: `url(${fireSrc(size)})` }} />
    </div>
  );
}

/** The guild hall's fire. White-gold, it says so, because the color is the only other sign. */
export function Hearth({ whiteGold }: { whiteGold: boolean }) {
  return (
    <div className={cx("hearth", whiteGold && "hearth-white-gold")} {...(whiteGold && { role: "img", "aria-label": "The hearth burns white-gold" })}>
      <div className="fire-glow scale-110 opacity-65" />
      <div className="moving-fire motion-safe:animate-burn" style={{ backgroundImage: `url(${hearthSrc(whiteGold)})` }} />
    </div>
  );
}

/** Wider and stronger with the fire. */
const GLOWS: Record<FireSize, string> = {
  1: "scale-75 opacity-35",
  2: "scale-90 opacity-45",
  3: "scale-110 opacity-55",
  4: "scale-130 opacity-65",
  5: "scale-150 opacity-75",
};
