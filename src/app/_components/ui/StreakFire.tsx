import Image from "next/image";
import type { FireStage } from "@/lib/streaks";
import { cx } from "./cx";

// The main streak's fire (R11.5, round-11-art/flames/): the server says how big it is. It's only a
// picture, so the words beside it say what it shows.

const flameSrc = (stage: FireStage) => `/flames/flame-day-${String(stage).padStart(3, "0")}.svg`;

/** The flame on its own, or the logs that wait for one. */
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

const FLAME_SIZE: Record<FireStage, string> = { 1: "scale-65", 3: "scale-80", 7: "scale-90", 30: "scale-95", 100: "scale-100" };

/** The brazier with the fire in it, or its unlit logs. It's as tall as its parent, up to a point. */
export function Brazier({ stage }: { stage: FireStage | null }) {
  return (
    <div className="relative aspect-brazier h-full max-h-72">
      {stage === null ? (
        <Image src="/scenes/brazier-logs.svg" alt="" width={150} height={70} loading="eager" className="absolute inset-x-1/6 bottom-1/4 h-auto w-2/3" />
      ) : (
        <div className={cx("absolute inset-x-0 top-0 origin-bottom", FLAME_SIZE[stage])}>
          <Image
            src={flameSrc(stage)}
            alt=""
            width={240}
            height={240}
            loading="eager"
            className="h-auto w-full origin-bottom motion-safe:animate-flicker"
          />
        </div>
      )}
      <Image src="/scenes/brazier.svg" alt="" width={200} height={86} loading="eager" className="absolute inset-x-1/12 bottom-0 h-auto w-5/6" />
    </div>
  );
}
