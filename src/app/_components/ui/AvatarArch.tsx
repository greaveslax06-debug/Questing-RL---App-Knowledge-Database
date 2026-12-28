import Image from "next/image";
import { AVATAR_DESCRIPTIONS, avatarSrc, type Avatar, type AvatarLook } from "@/lib/avatars";
import { cx } from "./cx";

// The avatar and the gold arch it stands in (R11.3, round-11-art/scenes/character-arch.svg).

/** One avatar's drawing, as wide as what holds it. */
export function AvatarImage({ avatar, look, decorative = false }: { avatar: Avatar; look: AvatarLook; decorative?: boolean }) {
  return (
    <Image
      src={avatarSrc(avatar, look)}
      alt={decorative ? "" : AVATAR_DESCRIPTIONS[avatar]}
      width={160}
      height={256}
      loading="eager"
      className="h-auto w-full"
    />
  );
}

/**
 * The arch, with the avatar in it, or empty until one is picked. It fills its parent's width. The
 * tall one is for the character sheet, where it's also at least as tall as its row, and what the
 * avatar holds may reach over its edge. The wide one is for choosing.
 */
export function AvatarArch(props: { avatar: Avatar | null; look: AvatarLook; shape: "tall" | "wide"; className?: string }) {
  const tall = props.shape === "tall";
  return (
    <div className={cx("relative", tall ? "aspect-arch" : "aspect-arch-wide", props.className)}>
      <svg aria-hidden="true" viewBox="0 0 146 340" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path
          d="M6 334V84C6 40 36 14 73 5c37 9 67 35 67 79v250Z"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          className={cx("stroke-frame", tall ? "fill-surface" : "fill-arch")}
        />
        {tall && (
          <path
            d="M13 327V86c0-38 26-61 60-70 34 9 60 32 60 70v241Z"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            className="fill-arch stroke-frame-inner"
          />
        )}
        <path d="M73 30 28 327h90Z" className="fill-arch-light" />
        <path d={tall ? "M13 298h120v29H13Z" : "M8 302h130v30H8Z"} className="fill-surface" />
        {tall && <path d="M73-2l8 8-8 8-8-8Z" className="fill-accent" />}
      </svg>
      {props.avatar && (
        <div className={cx("absolute", tall ? "-inset-x-2 bottom-3" : "inset-x-5 bottom-4")}>
          <AvatarImage avatar={props.avatar} look={props.look} />
        </div>
      )}
    </div>
  );
}
