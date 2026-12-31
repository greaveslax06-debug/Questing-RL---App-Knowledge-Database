// An avatar's look (R11.3 and R13.2 of docs/IMPLEMENTATION_SPEC.md; docs/LEVEL_UNLOCKS.md, Identity Titles).

import { AVATAR_LOOKS, type AvatarLook } from "@/lib/avatars";

/**
 * The look a character has earned: no gear yet, first gear from Level 10, full gear from 20 and
 * gilded from 30.
 * `level` is the character's own, which never goes down, so the look never goes back.
 */
export function avatarLook(level: number): AvatarLook {
  return AVATAR_LOOKS.findLast((from) => level >= from) ?? AVATAR_LOOKS[0];
}
