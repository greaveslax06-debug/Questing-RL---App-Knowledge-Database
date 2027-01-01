import { beforeEach, describe, expect, it } from "vitest";
import { DOORS, type SoundKind } from "./sound";
import { SoundPlayer } from "./soundPlayer";

// A stand-in for the browser's audio that writes down what it was asked to play.

type Playing = { name: string; loop: boolean; from: number; loopStart: number; loopEnd: number; stopsAt: number | null; onended: (() => void) | null };

let played: Playing[];
let context: { state: string; currentTime: number } | null;
let fetched: string[];
let off: Set<SoundKind>;
let clock: number;
let broken: boolean;
let player: SoundPlayer;

/** What can be heard: started, not told to stop. */
const heard = () => played.filter((p) => p.stopsAt === null).map((p) => p.name);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeContext() {
  const made = {
    state: "suspended",
    currentTime: 0,
    destination: {},
    resume: async () => void (made.state = "running"),
    suspend: async () => void (made.state = "suspended"),
    decodeAudioData: async (file: { name: string }) => file,
    createGain: () => ({
      connect: (to: unknown) => to,
      gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} },
    }),
    createBufferSource: () => {
      const source = {
        buffer: { name: "" },
        name: "",
        loop: false,
        from: 0,
        loopStart: 0,
        loopEnd: 0,
        stopsAt: null as number | null,
        onended: null,
        connect: (to: unknown) => to,
        start: (...[, from = 0]: number[]) => {
          source.name = source.buffer.name;
          source.from = from;
          played.push(source);
        },
        stop: (at: number) => void (source.stopsAt = at),
      };
      return source;
    },
  };
  context = made;
  return made as unknown as AudioContext;
}

beforeEach(() => {
  played = [];
  context = null;
  fetched = [];
  off = new Set();
  clock = 0;
  broken = false;
  player = new SoundPlayer({
    createContext: fakeContext,
    load: async (file) => {
      fetched.push(file);
      if (broken) throw new Error("offline");
      return { name: file.replace("/sounds/", "").replace(".mp3", "") } as unknown as ArrayBuffer;
    },
    isOn: (kind) => !off.has(kind),
    now: () => clock,
  });
});

const SONG = "Dawns_Edge_faded";

describe("TC-SOUND-001: the opening song", () => {
  it("nothing plays, and no audio is even made, before the first tap", async () => {
    player.setPlace("outdoors-day");
    player.playEffect("achievement");
    player.prepareSong();
    await settle();
    expect(context).toBeNull();
    expect(played).toEqual([]);
    player.tapped();
    await settle();
    // The achievement has had its moment.
    expect(heard()).toEqual(["outdoors-day"]);
  });

  it("plays over the backgrounds from screen to screen until it ends", async () => {
    const news: boolean[] = [];
    player.subscribe(() => news.push(player.songPlaying()));
    player.setPlace("outdoors-day");
    player.tapped();
    player.playSong();
    await settle();
    expect(heard().sort()).toEqual([SONG, "outdoors-day"]);
    player.setPlace("library");
    player.playSong();
    await settle();
    expect(heard().sort()).toEqual([SONG, "library"]);
    player.setPlace(null);
    expect(heard()).toEqual([SONG]);
    played.find((p) => p.name === SONG)!.onended!();
    expect(player.songPlaying()).toBe(false);
    expect(news).toEqual([true, false]);
  });

  it("can be stopped, even before it has loaded", async () => {
    player.tapped();
    player.playSong();
    player.stopSong();
    await settle();
    expect(heard()).toEqual([]);
    player.playSong();
    await settle();
    expect(heard()).toEqual([SONG]);
    player.stopSong();
    expect(heard()).toEqual([]);
    expect(player.songPlaying()).toBe(false);
  });

  it("waits for a tap when the day was begun without one", async () => {
    player.playSong();
    await settle();
    expect(played).toEqual([]);
    player.tapped();
    player.tapped();
    await settle();
    expect(heard()).toEqual([SONG]);
  });
});

describe("TC-SOUND-002: backgrounds", () => {
  it("loop without a gap, and carry on between screens that share one", async () => {
    player.tapped();
    player.setPlace("outdoors-night");
    await settle();
    player.setPlace("outdoors-night");
    await settle();
    expect(played).toHaveLength(1);
    expect(played[0]).toMatchObject({ loop: true, from: 0.5, loopStart: 0.5, loopEnd: 120.5 });
  });

  it("only the last screen's plays when the player moves on quickly", async () => {
    player.tapped();
    player.setPlace("outdoors-day");
    player.setPlace("library");
    player.setPlace(null);
    player.setPlace("library");
    await settle();
    expect(played.map((p) => p.name)).toEqual(["library"]);
  });

  it("come back at the next tap after one couldn't load, with no error", async () => {
    broken = true;
    player.setPlace("library");
    player.tapped();
    await settle();
    expect(played).toEqual([]);
    broken = false;
    player.tapped();
    await settle();
    expect(heard()).toEqual(["library"]);
  });
});

describe("TC-SOUND-002: effects", () => {
  it("each takes over from the one before", async () => {
    player.tapped();
    await settle();
    player.playEffect("quest-complete");
    await settle();
    player.playEffect("level-up");
    await settle();
    expect(played.map((p) => p.name)).toEqual(["quest-complete", "level-up"]);
    expect(heard()).toEqual(["level-up"]);
  });

  it("one that loads too late is left out", async () => {
    player.tapped();
    await Promise.resolve();
    player.playEffect("bar-fill");
    clock = 1001;
    await settle();
    expect(played).toEqual([]);
  });
});

describe("TC-DOOR-001: the doors' sound", () => {
  it("plays with the song from the very first tap, and is fetched ahead of it", async () => {
    player.setPlace("outdoors-day");
    player.prepareDoors(DOORS.morning);
    player.prepareSong();
    await settle();
    expect(fetched).toEqual(["/sounds/doors-morning.mp3", `/sounds/${SONG}.mp3`]);
    player.playDoors(DOORS.morning);
    await settle();
    expect(played).toEqual([]);
    player.tapped();
    player.playDoors(DOORS.morning);
    player.playSong();
    await settle();
    expect(heard().sort()).toEqual([SONG, "doors-morning", "outdoors-day"]);
  });

  it("follows the switch for sound effects, and the song plays without it", async () => {
    off.add("effects");
    player.prepareDoors(DOORS.morning);
    player.tapped();
    player.playDoors(DOORS.morning);
    player.playSong();
    await settle();
    expect(heard()).toEqual([SONG]);
    expect(fetched).not.toContain("/sounds/doors-morning.mp3");
  });

  it("TC-HALL-001: is the evening's own at the end of the day", async () => {
    player.prepareDoors(DOORS.evening);
    await settle();
    expect(fetched).toEqual(["/sounds/doors-evening.mp3"]);
    player.tapped();
    player.playDoors(DOORS.evening);
    await settle();
    expect(heard()).toEqual(["doors-evening"]);
  });

  it("is left out when it loads too late to land with the doors", async () => {
    player.tapped();
    player.playDoors(DOORS.morning);
    clock = 301;
    await settle();
    expect(played).toEqual([]);
  });
});

describe("TC-PAGE-001: the page's sound", () => {
  it("plays from the very first tap, beside everything else, and quiets the page before it", async () => {
    player.setPlace("library");
    player.preparePage();
    await settle();
    expect(fetched).toEqual(["/sounds/page-turn.mp3"]);
    player.tapped();
    player.playPage();
    await settle();
    player.playEffect("achievement");
    await settle();
    expect(heard().sort()).toEqual(["achievement", "library", "page-turn"]);
    player.playPage();
    await settle();
    expect(heard().sort()).toEqual(["achievement", "library", "page-turn"]);
    expect(played.filter((p) => p.name === "page-turn")).toHaveLength(2);
  });

  it("follows its own switch, not the one for sound effects", async () => {
    off.add("effects");
    player.tapped();
    player.playPage();
    await settle();
    expect(heard()).toEqual(["page-turn"]);
    off.add("page");
    player.switched();
    player.playPage();
    await settle();
    expect(heard()).toEqual([]);
  });

  it("is left out when the page has turned before it loads", async () => {
    player.tapped();
    player.playPage();
    clock = 201;
    await settle();
    expect(played).toEqual([]);
  });
});

describe("TC-SOUND-002: switches and the background", () => {
  async function everything() {
    player.setPlace("library");
    player.tapped();
    player.playSong();
    await settle();
    player.playEffect("achievement");
    await settle();
  }

  it.each([
    ["music", ["achievement", "library"]],
    ["background", [SONG, "achievement"]],
    ["effects", [SONG, "library"]],
  ] as const)("turning off %s stops only that", async (kind, left) => {
    await everything();
    off.add(kind);
    player.switched();
    await settle();
    expect(heard().sort()).toEqual([...left]);
  });

  it("with everything off nothing is fetched, and turning the background on starts it", async () => {
    off = new Set(["music", "background", "effects", "page"]);
    player.prepareSong();
    await everything();
    expect(fetched).toEqual([]);
    expect(context).toBeNull();
    off.delete("background");
    player.switched();
    await settle();
    expect(heard()).toEqual(["library"]);
  });

  it("all sound pauses while the app is away, and a tap wakes it if the browser didn't", async () => {
    await everything();
    expect(context!.state).toBe("running");
    player.setAway(true);
    expect(context!.state).toBe("suspended");
    player.tapped();
    expect(context!.state).toBe("suspended");
    player.setAway(false);
    expect(context!.state).toBe("running");
    context!.state = "interrupted";
    player.tapped();
    expect(context!.state).toBe("running");
  });

  it("stays quiet where the browser has no audio", () => {
    const silent = new SoundPlayer({
      createContext: () => {
        throw new Error("no audio");
      },
      load: async () => new ArrayBuffer(0),
      isOn: () => true,
      now: () => 0,
    });
    expect(() => {
      silent.tapped();
      silent.setPlace("library");
      silent.playSong();
      silent.setAway(true);
      silent.stopSong();
    }).not.toThrow();
  });
});
