// The three avatars (docs/CHARACTER_CREATION.md, Screen 1; R13.2 of docs/IMPLEMENTATION_SPEC.md). An avatar is
// only a look: it changes nothing about quests, XP or the title. Browser-safe. The app sends only which
// one was picked, and the server works out its look.

import { z } from "zod";

/** Must match the Avatar enum in prisma/schema.prisma; the build checks it. In the order they're shown. */
export const AVATARS = ["GUARD", "SCOUT", "SCHOLAR"] as const;
export type Avatar = (typeof AVATARS)[number];

/** The levels whose look has its own drawing. */
export const AVATAR_LOOKS = [1, 10, 20, 30] as const;
export type AvatarLook = (typeof AVATAR_LOOKS)[number];

/** An avatar's name and the line under it. They show where one is picked, and nowhere else. */
export const AVATAR_TEXT: Record<Avatar, { name: string; line: string }> = {
  GUARD: { name: "Guard", line: "Steady and strong" },
  SCOUT: { name: "Scout", line: "Quick and watchful" },
  SCHOLAR: { name: "Scholar", line: "Curious and calm" },
};

/** For screen readers: "Rowan as the Guard, hooded, with the face hidden". */
export function avatarDescription(avatar: Avatar, characterName?: string): string {
  const name = AVATAR_TEXT[avatar].name;
  return `${characterName ? `${characterName} as the` : "The"} ${name}, hooded, with the face hidden`;
}

const fileName = (avatar: Avatar, look: AvatarLook) => `${avatar.toLowerCase()}-level-${String(look).padStart(2, "0")}.webp`;

/** The avatar in its arch: a smaller copy of round-13-art/avatars, without the empty edges. */
export const avatarSrc = (avatar: Avatar, look: AvatarLook) => `/avatars/${fileName(avatar, look)}`;
export const AVATAR_SIZE = { width: 440, height: 760 };

/** The avatar without its arch, for the summit: cut from round-13-art/figures. */
export const figureSrc = (avatar: Avatar, look: AvatarLook) => `/figures/${fileName(avatar, look)}`;

export const avatarChoice = z.enum(AVATARS, { error: "Choose one of the three avatars." });

/** PATCH /api/character/avatar. Anything else sent along, such as a look or a level, is ignored. */
export const avatarInput = z.object({ avatar: avatarChoice });
