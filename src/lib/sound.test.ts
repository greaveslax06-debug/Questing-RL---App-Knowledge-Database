import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BACKGROUNDS, DOORS, EFFECTS, PAGE, SONG, backgroundFor, logSound, momentSound, soundFile, soundSwitches, type SoundName } from "./sound";

describe("TC-SOUND-002: each screen has its own background", () => {
  it("is outdoors on the character sheet, by day until 7:00 PM and by night until 5:00 AM", () => {
    expect([5, 8, 18].map((hour) => backgroundFor("/", hour))).toEqual(Array(3).fill("outdoors-day"));
    expect([19, 22, 0, 4].map((hour) => backgroundFor("/", hour))).toEqual(Array(4).fill("outdoors-night"));
    expect(backgroundFor("/end-day", 22)).toBe("outdoors-night");
    expect(backgroundFor("/codex", 8)).toBe("outdoors-day");
  });

  it("is a library on the quest log at any hour, and quiet on the log and in Settings", () => {
    for (const hour of [8, 22]) {
      expect(backgroundFor("/quests", hour)).toBe("library");
      expect(backgroundFor("/create-quest", hour)).toBe("library");
      expect(["/log", "/settings", "/create", "/complete-character"].map((path) => backgroundFor(path, hour))).toEqual(Array(4).fill(null));
    }
  });
});

describe("TC-SOUND-002: four moments have a sound, and the rest none", () => {
  const bar = { attribute: { name: "Strength", added: 1, pointsIntoLevel: 2, pointsForNextLevel: 3, newInLevel: 1 } };

  it("a finished quest, a level-up and an achievement each have their own", () => {
    expect(momentSound("QUEST_COMPLETED")).toBe("quest-complete");
    expect(momentSound("LEVEL_UP")).toBe("level-up");
    expect(momentSound("ACHIEVEMENT_UNLOCKED")).toBe("achievement");
    expect(momentSound("ACHIEVEMENTS_BACKFILLED")).toBe("achievement");
    expect(momentSound("SKILL_LEVEL_UP")).toBeNull();
  });

  it("a log's bar has a soft one, which gives way to a bigger one that came with it", () => {
    expect(logSound(bar, [])).toBe("bar-fill");
    expect(logSound(bar, [{ type: "XP_GAINED" }, { type: "SKILL_LEVEL_UP" }])).toBe("bar-fill");
    for (const type of ["QUEST_COMPLETED", "LEVEL_UP", "ACHIEVEMENT_UNLOCKED"] as const) expect(logSound(bar, [{ type }])).toBeNull();
  });

  it("a log that fills no bar has none", () => {
    expect(logSound(null, [])).toBeNull();
    expect(logSound({ attribute: null }, [])).toBeNull();
    expect(logSound({ attribute: { ...bar.attribute, added: 0, newInLevel: 0 } }, [])).toBeNull();
  });
});

describe("TC-SOUND-002: the switches", () => {
  function device() {
    const saved = new Map<string, string>();
    return { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
  }

  it("are all on at first, turn off one at a time, and stay off when the app is opened again", () => {
    const phone = device();
    const switches = soundSwitches(() => phone);
    const on = (s: typeof switches) => (["music", "background", "effects"] as const).filter((kind) => s.isOn(kind));
    expect(on(switches)).toEqual(["music", "background", "effects"]);
    switches.set("background", false);
    expect(on(switches)).toEqual(["music", "effects"]);
    expect(on(soundSwitches(() => phone))).toEqual(["music", "effects"]);
    switches.set("background", true);
    expect(on(soundSwitches(() => phone))).toEqual(["music", "background", "effects"]);
    expect(on(soundSwitches(device))).toEqual(["music", "background", "effects"]);
  });

  it("work until the app closes where the browser keeps nothing, and tell who's listening", () => {
    const switches = soundSwitches(() => {
      throw new Error("blocked");
    });
    let told = 0;
    const leave = switches.subscribe(() => void (told += 1));
    expect(switches.isOn("music")).toBe(true);
    switches.set("music", false);
    expect(switches.isOn("music")).toBe(false);
    leave();
    switches.set("music", true);
    expect(told).toBe(1);
  });
});

describe("TC-PAGE-001: the two switches for pages", () => {
  it("are on at first, apart from each other, and stay as set after the app is closed", () => {
    const kept = new Map<string, string>();
    const device = () => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
    const switches = soundSwitches(device);
    expect([switches.isOn("turn"), switches.isOn("page")]).toEqual([true, true]);
    switches.set("page", false);
    expect([switches.isOn("turn"), switches.isOn("page"), switches.isOn("effects")]).toEqual([true, false, true]);
    switches.set("turn", false);
    const later = soundSwitches(device);
    expect([later.isOn("turn"), later.isOn("page"), later.isOn("effects")]).toEqual([false, false, true]);
  });
});

describe("the sound files", () => {
  const names: SoundName[] = [SONG, ...BACKGROUNDS, ...EFFECTS];
  const all: SoundName[] = [...names, PAGE, DOORS.morning, DOORS.evening];

  it("are the approved ones, and the app has no others", () => {
    expect(readdirSync("public/sounds").sort()).toEqual(all.map((name) => `${name}.mp3`).sort());
    for (const name of [DOORS.morning, DOORS.evening]) {
      expect(readFileSync(`public${soundFile(name)}`).equals(readFileSync(`round-13-art/sounds/${name}.mp3`)), name).toBe(true);
    }
    expect(readFileSync(`public${soundFile(PAGE)}`).equals(readFileSync("round-13-art/page-turn/page-sound.mp3"))).toBe(true);
    for (const name of names) {
      expect(readFileSync(`public${soundFile(name)}`).equals(readFileSync(`round-12-sounds/${name}.mp3`)), name).toBe(true);
    }
  });

  it("each have their source and license listed", () => {
    const [, sources] = readFileSync("round-12-sounds/README.md", "utf8").split("## Sources and licenses");
    // The song has its own row. The rest share one, and are named in the list of what plays when.
    expect(sources).toMatch(/Dawns_Edge_faded\.mp3.*Suno on a paid plan, 12\/30\/2026.*\|.*Travis's/);
    expect(sources).toMatch(/All the others.*Made from scratch.*\|.*Part of this project/);
    for (const name of names) expect(readFileSync("round-12-sounds/README.md", "utf8")).toContain(`\`${name}.mp3\` |`);
  });
});
