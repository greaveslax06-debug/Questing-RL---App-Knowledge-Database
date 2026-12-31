import Image from "next/image";
import { AVATAR_SIZE, avatarDescription, avatarSrc, type Avatar, type AvatarLook } from "@/lib/avatars";
import { cx } from "./cx";

// The avatar and the gold arch it stands in (R13.2). The pictures hold both.

/** One avatar in its arch, as wide as what holds it unless a `className` says otherwise. */
export function AvatarImage(props: { avatar: Avatar; look: AvatarLook; alt: string; className?: string }) {
  return (
    <Image
      src={avatarSrc(props.avatar, props.look)}
      alt={props.alt}
      {...AVATAR_SIZE}
      // The copies are already at the size they're shown.
      unoptimized
      loading="eager"
      className={cx("h-auto", props.className ?? "w-full")}
    />
  );
}

/** The arch with the avatar in it, or empty until one is picked. As wide as its `className` says. */
export function AvatarArch(props: { avatar: Avatar | null; look: AvatarLook; characterName?: string; className?: string }) {
  return (
    <div className={cx("aspect-arch", props.className)}>
      {props.avatar ? (
        <AvatarImage avatar={props.avatar} look={props.look} alt={avatarDescription(props.avatar, props.characterName)} />
      ) : (
        <EmptyArch />
      )}
    </div>
  );
}

/** The arch's outline, where the pictures have theirs. */
function EmptyArch() {
  return (
    <svg aria-hidden="true" viewBox="0 0 440 760" className="size-full">
      <path d="M14 752V232C14 104 106 12 220 12s206 92 206 220v520Z" strokeWidth="8" className="fill-shade stroke-gilding" />
      <path d="M36 752V236C36 116 118 34 220 34s184 82 184 202v516" strokeWidth="3" className="fill-none stroke-frame" />
    </svg>
  );
}
