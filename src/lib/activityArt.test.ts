import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DRAWINGS } from "../app/_components/ui/drawings";
import { BUILT_ATTRIBUTES } from "../server/game/config";
import { activityIconName, attributeTone } from "./activityArt";
import { catalogOptions } from "./catalogOptions.fixture";

const catalog = catalogOptions();

describe("TC-ICON-001: every activity has an icon in its attribute's color", () => {
  it("every active activity in the catalog has one", () => {
    const without = catalog.filter((a) => activityIconName(a) === null).map((a) => `${a.name} (${a.specialization})`);
    expect(without).toEqual([]);
  });

  it("Run and Boxing have their own, Chess has the one for Games, and Water is grey", () => {
    const shown = (name: string) => {
      const activity = catalog.find((a) => a.name.startsWith(name))!;
      return [activityIconName(activity), attributeTone(activity.attribute)];
    };
    expect(shown("Run")).toEqual(["running", "endurance"]);
    expect(shown("Boxing")).toEqual(["boxing", "endurance"]);
    expect(shown("Chess")).toEqual(["games", "focus"]);
    expect(shown("Water")).toEqual(["water", null]);
  });

  it("an activity without its own icon follows its specialization, and an unknown one has none", () => {
    expect(activityIconName({ activityGroup: "NEW", specialization: "Music" })).toBe("music");
    expect(activityIconName({ activityGroup: "NEW", specialization: "Astrology" })).toBeNull();
  });

  it("the six attributes each have an icon, named after their color", () => {
    const tones = BUILT_ATTRIBUTES.map(attributeTone);
    expect(new Set(tones).size).toBe(6);
    for (const tone of tones) expect(DRAWINGS).toHaveProperty(tone!);
  });
});

describe("the app's drawings", () => {
  it("no emoji is left in the app", () => {
    const src = join(process.cwd(), "src");
    const found = (readdirSync(src, { recursive: true }) as string[])
      .filter((file) => /\.(ts|tsx|css)$/.test(file))
      .flatMap((file) => {
        const text = readFileSync(join(src, file), "utf8");
        const symbols = text.match(/[\p{Extended_Pictographic}\u2700-\u27bf\u2190-\u21ff]/gu);
        return symbols ? [`${file}: ${[...new Set(symbols)].join(" ")}`] : [];
      });
    expect(found).toEqual([]);
  });
});
