import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

// TC-LOOK-001 and TC-BOOK-001: text can be read on whatever it sits on, and the page's pictures stay
// light. The colors are read from the theme itself.

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

function variables(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}
const blockAfter = (start: string) => css.slice(css.indexOf(start), css.indexOf("\n}", css.indexOf(start)));

const book = variables(blockAfter(":root {"));

/** The colors in a value, following any variable it names. */
function hexes(name: string): string[] {
  const value = book[name];
  if (value === undefined) throw new Error(`No --${name} in the theme`);
  const named = [...value.matchAll(/var\(--([\w-]+)\)/g)].flatMap(([, other]) => hexes(other));
  return [...(value.match(/#[0-9a-f]{6}\b/gi) ?? []), ...named];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const INKS = [
  "foreground",
  "quiet",
  "accent",
  "heading",
  "good",
  "xp",
  "rarity-common",
  "rarity-uncommon",
  "rarity-rare",
  "rarity-epic",
];

/** Everything words sit on. The fleck is the lightest spot on the vellum. */
const PAGE = ["background", "vellum-fleck", "surface", "row"];

function tooFaint(inks: string[], grounds: string[]): string[] {
  return inks.flatMap((ink) =>
    grounds.flatMap((ground) =>
      hexes(ink).flatMap((text) =>
        hexes(ground)
          .filter((behind) => contrast(text, behind) < 4.5)
          .map((behind) => `${ink} ${text} on ${ground} ${behind}: ${contrast(text, behind).toFixed(2)}`),
      ),
    ),
  );
}

describe("TC-LOOK-001: the theme's text can be read", () => {
  it("on the page, a dialog, a field, the tab bar and a chosen row", () => {
    expect(tooFaint(INKS, [...PAGE, "bar", "chosen-from", "chosen-to"])).toEqual([]);
  });

  it("the attributes' names and icons, on the page", () => {
    const tones = ["strength", "endurance", "dexterity", "knowledge", "focus", "charisma", "vitality"];
    expect(tooFaint(tones, PAGE)).toEqual([]);
  });

  it("on main buttons and Google's own button", () => {
    expect(tooFaint(["button-text"], ["button-fleck"])).toEqual([]);
    expect(tooFaint(["google-button-text"], ["google-button-fill"])).toEqual([]);
  });

  it("on the login screen's sky, and nothing moves when the device asks for less motion", () => {
    expect(tooFaint(["carved", "on-dawn"], ["night"])).toEqual([]);
    const read = (file: string) => readFileSync(new URL(`./_components/${file}.tsx`, import.meta.url), "utf8");
    const moving = read("ui/RewardScreen") + read("ui/ProgressBar") + read("ui/StreakFire") + read("RewardScreens");
    expect(moving).toMatch(/motion-safe:animate-/);
    expect((moving + read("DailyLogin")).match(/(?<!motion-safe:)\banimate-/g)).toBeNull();
  });

  it("looks the same whatever the device is set to", () => {
    expect(css).not.toMatch(/prefers-color-scheme/);
  });
});

describe("TC-BOOK-001: the black book", () => {
  const folder = new URL("../../public/book/", import.meta.url);

  it("every picture the theme names is there, and none is left over", () => {
    const named = [...css.matchAll(/url\("\/book\/([\w-]+\.webp)"\)/g)].map(([, file]) => file);
    for (const file of named) expect(existsSync(new URL(file, folder)), file).toBe(true);
    expect(readdirSync(folder).sort()).toEqual([...new Set(named)].sort());
  });

  it("they weigh less than 120 KB together, so a screen opens as fast as before", () => {
    const bytes = readdirSync(folder).reduce((sum, file) => sum + statSync(new URL(file, folder)).size, 0);
    expect(bytes).toBeLessThan(120 * 1024);
  });

  it("nothing of the parchment or the blue stone is left", () => {
    expect(css).not.toMatch(/parchment|--backdrop|--seal/);
  });

  it("no screen names a color, a font or a size of its own", () => {
    const screens = readdirSync(new URL("./_components/", import.meta.url), { recursive: true, encoding: "utf8" });
    const raw = screens
      .filter((file) => file.endsWith(".tsx"))
      .filter((file) => {
        const code = readFileSync(new URL(`./_components/${file.replaceAll("\\", "/")}`, import.meta.url), "utf8");
        return /#[0-9a-f]{6}\b|\b(?:w|h|p|m|px|py|text|bg|size|gap)-\[/i.test(code);
      });
    expect(raw).toEqual([]);
  });
});
