import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// TC-LOOK-001: text can be read on whatever it sits on. The colors are read from the theme itself.

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

function variables(block: string): Record<string, string> {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}
const blockAfter = (start: string) => css.slice(css.indexOf(start), css.indexOf("\n}", css.indexOf(start)));

const hall = variables(blockAfter(":root {"));
const parchment = { ...hall, ...variables(blockAfter("@utility parchment {")) };

/** The colors in a value, following any variable it names. */
function hexes(theme: Record<string, string>, name: string): string[] {
  const value = theme[name];
  if (value === undefined) throw new Error(`No --${name} in the theme`);
  const named = [...value.matchAll(/var\(--([\w-]+)\)/g)].flatMap(([, other]) => hexes(theme, other));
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

function tooFaint(theme: Record<string, string>, inks: string[], grounds: string[]): string[] {
  return inks.flatMap((ink) =>
    grounds.flatMap((ground) =>
      hexes(theme, ink).flatMap((text) =>
        hexes(theme, ground)
          .filter((behind) => contrast(text, behind) < 4.5)
          .map((behind) => `${ink} ${text} on ${ground} ${behind}: ${contrast(text, behind).toFixed(2)}`),
      ),
    ),
  );
}

describe("TC-LOOK-001: the theme's text can be read", () => {
  it("on stone: the page, panels, rows, the tab bar and a chosen row", () => {
    const grounds = ["background", "backdrop", "surface", "row", "bar", "chosen-from", "chosen-to"];
    expect(tooFaint(hall, INKS, grounds)).toEqual([]);
  });

  it("the attributes' names and the day's XP, on the cards that show them", () => {
    const tones = ["strength", "endurance", "dexterity", "knowledge", "focus", "charisma", "vitality", "gain", "streak"];
    expect(tooFaint(hall, tones, ["background", "backdrop", "surface", "row"])).toEqual([]);
  });

  it("on parchment, its panels and its rows", () => {
    const grounds = ["parchment", "background", "surface", "row", "chosen-from"];
    expect(tooFaint(parchment, INKS, grounds)).toEqual([]);
  });

  it("on main buttons, the quest card's ribbon and Google's own button", () => {
    const buttons = ["button-top", "button-bottom"];
    expect(tooFaint(hall, ["button-text"], buttons)).toEqual([]);
    expect(tooFaint(parchment, ["button-text"], buttons)).toEqual([]);
    expect(tooFaint(hall, ["seal-text"], ["seal-top", "seal-bottom"])).toEqual([]);
    expect(tooFaint(hall, ["google-button-text"], ["google-button-fill"])).toEqual([]);
  });

  it("on a big moment's sky, and nothing moves when the device asks for less motion", () => {
    expect(tooFaint(hall, ["carved", "on-dawn"], ["dawn"])).toEqual([]);
    const screen = readFileSync(new URL("./_components/ui/RewardScreen.tsx", import.meta.url), "utf8");
    const bar = readFileSync(new URL("./_components/ui/ProgressBar.tsx", import.meta.url), "utf8");
    const fire = readFileSync(new URL("./_components/ui/StreakFire.tsx", import.meta.url), "utf8");
    const login = readFileSync(new URL("./_components/DailyLogin.tsx", import.meta.url), "utf8");
    expect(tooFaint(hall, ["carved", "on-dawn"], ["night"])).toEqual([]);
    expect(screen + bar + fire).toMatch(/motion-safe:animate-/);
    expect((screen + bar + fire + login).match(/(?<!motion-safe:)\banimate-/g)).toBeNull();
  });

  it("looks the same whatever the device is set to", () => {
    expect(css).not.toMatch(/prefers-color-scheme/);
  });
});
