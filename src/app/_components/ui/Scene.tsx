import Image from "next/image";
import type { CSSProperties } from "react";
import { figureSrc, type Avatar, type AvatarLook } from "@/lib/avatars";
import { cx } from "./cx";

// What the painted scenes share (ui/RewardScreen.tsx, ui/GuildDoors.tsx): a painting, and the avatar
// standing in it as a picture of its own.

/** Done once the picture is there, or can't be had. */
export function pictureLoads(src: string): Promise<unknown> {
  const picture = new window.Image();
  picture.src = src;
  return picture.decode().catch(() => undefined);
}

export function Picture({ src, className, style }: { src: string; className: string; style?: CSSProperties }) {
  return <Image src={src} alt="" fill unoptimized loading="eager" className={className} style={style} />;
}

/** The avatar with a soft shadow under its feet. `className` places it in the scene. */
export function Figure({ avatar, look, className, style }: { avatar: Avatar; look: AvatarLook; className: string; style?: CSSProperties }) {
  return (
    <div className={cx("aspect-figure", className)} style={style}>
      <div className="feet-shadow" />
      <Picture src={figureSrc(avatar, look)} className="object-contain" />
    </div>
  );
}
