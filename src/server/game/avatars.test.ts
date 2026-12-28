import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AVATARS, AVATAR_DESCRIPTIONS, AVATAR_LOOKS, avatarInput, avatarSrc } from "@/lib/avatars";
import { avatarLook } from "./avatars";
import { characterSummary } from "./character";
import { TITLE_RULES } from "./config";
import { levelUnlocks } from "./slots";

describe("avatars", () => {
  it("TC-AVATAR-002: the look changes at Levels 10, 20 and 30, along with the title", () => {
    expect([1, 9, 10, 19, 20, 29, 30].map(avatarLook)).toEqual([1, 1, 10, 10, 20, 20, 30]);
    expect(AVATAR_LOOKS.slice(1)).toEqual([...TITLE_RULES.tierLevels]);
    expect(levelUnlocks(9, 10).avatarLook).toBe(true);
    expect(levelUnlocks(10, 19).avatarLook).toBe(false);
    expect(levelUnlocks(18, 21).avatarLook).toBe(true);
  });

  it("TC-AVATAR-002: a correction that leaves XP owed doesn't change the look", () => {
    const { progress } = characterSummary(0, 20);
    expect(progress.xpOwed).toBeGreaterThan(0);
    expect(avatarLook(progress.level)).toBe(20);
  });

  it("EX-LVL-002: a look sent by the app is ignored, and a seventh avatar refused", () => {
    expect(avatarInput.parse({ avatar: "GUARD", look: 30, level: 30 })).toEqual({ avatar: "GUARD" });
    expect(avatarInput.safeParse({ avatar: "DRAGON" }).success).toBe(false);
    expect(avatarInput.safeParse({ look: 30 }).success).toBe(false);
  });

  it("every avatar has a drawing for each look, the same as in the art pack", () => {
    for (const [i, avatar] of AVATARS.entries()) {
      for (const look of AVATAR_LOOKS) {
        const src = avatarSrc(avatar, look);
        expect(existsSync(`public${src}`), src).toBe(true);
        const drawing = readFileSync(`public${src}`, "utf8").replaceAll("\r\n", "\n");
        const art = `round-11-art/avatars/${src.replace("/avatars/", `avatar-${i + 1}-`)}`;
        expect(drawing).toBe(readFileSync(art, "utf8").replaceAll("\r\n", "\n"));
        expect(drawing).toContain(`aria-label="${AVATAR_DESCRIPTIONS[avatar]}"`);
      }
    }
  });
});
