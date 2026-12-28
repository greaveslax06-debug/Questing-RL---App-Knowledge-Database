// The six avatars (docs/CHARACTER_CREATION.md, Screen 1; R11.3 of docs/IMPLEMENTATION_SPEC.md). An avatar is
// only a look: it changes nothing about quests, XP or the title. Browser-safe. The app sends only which
// one was picked, and the server works out its look.

import { z } from "zod";

/** Must match the Avatar enum in prisma/schema.prisma; the build checks it. In the order they're shown. */
export const AVATARS = ["TRAVELER", "READER", "SMITH", "SCOUT", "PERFORMER", "GUARD"] as const;
export type Avatar = (typeof AVATARS)[number];

/** The levels whose look has its own drawing. */
export const AVATAR_LOOKS = [1, 10, 20, 30] as const;
export type AvatarLook = (typeof AVATAR_LOOKS)[number];

/** For screen readers only: players see no names or classes, because an avatar is only a look. */
export const AVATAR_DESCRIPTIONS: Record<Avatar, string> = {
  TRAVELER: "A traveler with short brown hair, a blue tunic and a lantern staff",
  READER: "A reader with glasses, curly dark hair and a violet robe, holding a book",
  SMITH: "A broad, bald smith with a red beard, a leather apron and a hammer",
  SCOUT: "A scout with a long black braid, a green hood and a bow",
  PERFORMER: "A performer with golden hair, a feathered hat and a lute",
  GUARD: "An older guard with silver hair, a mail shirt and a round shield",
};

/** The drawing of an avatar's look, copied from round-11-art/avatars. */
export function avatarSrc(avatar: Avatar, look: AvatarLook): string {
  return `/avatars/${avatar.toLowerCase()}-level-${String(look).padStart(2, "0")}.svg`;
}

export const avatarChoice = z.enum(AVATARS, { error: "Choose one of the six avatars." });

/** PATCH /api/character/avatar. Anything else sent along, such as a look or a level, is ignored. */
export const avatarInput = z.object({ avatar: avatarChoice });
