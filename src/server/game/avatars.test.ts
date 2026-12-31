import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AVATARS, AVATAR_LOOKS, AVATAR_TEXT, avatarDescription, avatarInput, avatarSrc, figureSrc } from "@/lib/avatars";
import { avatarLook } from "./avatars";
import { characterSummary } from "./character";
import { LEVEL_TIERS, TITLE_RULES } from "./config";
import { levelUnlocks, tierReached } from "./slots";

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

  it("EX-LVL-002: a look sent by the app is ignored, and a fourth avatar or one of the old six refused", () => {
    expect(avatarInput.parse({ avatar: "GUARD", look: 30, level: 30 })).toEqual({ avatar: "GUARD" });
    for (const avatar of ["DRAGON", "TRAVELER", "READER", "SMITH", "PERFORMER"]) {
      expect(avatarInput.safeParse({ avatar }).success, avatar).toBe(false);
    }
    expect(avatarInput.safeParse({ look: 30 }).success).toBe(false);
  });

  it("TC-REWARD-002: Levels 10, 20 and 30 each name a tier, once", () => {
    expect(LEVEL_TIERS.map((t) => t.level)).toEqual([...TITLE_RULES.tierLevels]);
    expect([tierReached(9, 10), tierReached(19, 21), tierReached(29, 30)]).toEqual(["Adventurer", "Veteran", "Legend"]);
    expect([tierReached(8, 9), tierReached(10, 11)]).toEqual([null, null]);
  });

  it("the summit is the same painting as in the art pack", () => {
    const read = (path: string) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
    expect(read("public/scenes/summit-dawn.svg")).toBe(read("round-11-art/scenes/summit-dawn.svg"));
  });

  it("TC-AVATAR-003: there are three avatars, each with a name and a line", () => {
    expect(AVATARS.map((avatar) => AVATAR_TEXT[avatar])).toEqual([
      { name: "Guard", line: "Steady and strong" },
      { name: "Scout", line: "Quick and watchful" },
      { name: "Scholar", line: "Curious and calm" },
    ]);
    expect(avatarDescription("GUARD", "Rowan")).toBe("Rowan as the Guard, hooded, with the face hidden");
    expect(avatarDescription("SCHOLAR")).toBe("The Scholar, hooded, with the face hidden");
  });

  it("TC-AVATAR-003: every look has a small picture with its arch and one without, and no old avatar is left", () => {
    for (const [folder, src] of [["avatars", avatarSrc], ["figures", figureSrc]] as const) {
      const expected = AVATARS.flatMap((avatar) => AVATAR_LOOKS.map((look) => src(avatar, look)));
      expect(readdirSync(`public/${folder}`).map((file) => `/${folder}/${file}`).sort()).toEqual(expected.sort());
      for (const file of expected) expect(statSync(`public${file}`).size, file).toBeLessThan(50_000);
    }
  });

  it("TC-AVATAR-003: the migration empties every pick, the old guard's and scout's included", () => {
    const sql = readFileSync("prisma/migrations/20270110000000_three_avatars/migration.sql", "utf8");
    expect(sql).toContain('USING (NULL::"Avatar_new")');
  });
});
