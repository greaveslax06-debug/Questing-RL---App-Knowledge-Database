import {
  BACKGROUND_LOOP,
  DOORS_TOO_LATE,
  EFFECTS,
  EFFECT_TOO_LATE,
  FADES,
  PAGE,
  PAGE_TOO_LATE,
  SONG,
  soundFile,
  type BackgroundName,
  type DoorsName,
  type EffectName,
  type SoundKind,
  type SoundName,
} from "./sound";

// Plays the app's sounds (R12.4). It uses Web Audio, because a plain audio element leaves a gap where
// a background loops. Browsers allow no sound until the player taps, so nothing is made before
// `tapped`. A sound that can't load or play is left out quietly: the game never waits for one.

/** A sound that's playing, with the volume it fades by. */
type Voice = { source: AudioBufferSourceNode; volume: GainNode };

type Browser = {
  /** Throws where there's no Web Audio. */
  createContext: () => AudioContext;
  load: (file: string) => Promise<ArrayBuffer>;
  isOn: (kind: SoundKind) => boolean;
  /** Milliseconds, for telling when an effect is too late. */
  now: () => number;
};

export class SoundPlayer {
  private context: AudioContext | null = null;
  private away = false;
  private files = new Map<SoundName, Promise<ArrayBuffer>>();
  private sounds = new Map<SoundName, Promise<AudioBuffer>>();

  private place: BackgroundName | null = null;
  private background: { name: BackgroundName; voice: Voice | null } | null = null;
  private song: { voice: Voice | null } | null = null;
  /** The effect asked for last. An earlier one still loading is dropped. */
  private effect: { voice: Voice | null } | null = null;
  /** The page that turned last. */
  private page: { voice: Voice | null } | null = null;
  private listeners = new Set<() => void>();

  constructor(private readonly browser: Browser) {}

  /** Call on every tap or key press. The first one lets sound begin, and later ones wake it if it stopped. */
  tapped(): void {
    if (!this.context) {
      const { isOn } = this.browser;
      if (!isOn("music") && !isOn("background") && !isOn("effects") && !isOn("page")) return;
      try {
        this.context = this.browser.createContext();
      } catch {
        return;
      }
    }
    this.wake();
    if (this.browser.isOn("effects")) for (const name of EFFECTS) this.sound(name).catch(() => undefined);
    if (this.browser.isOn("page")) this.sound(PAGE).catch(() => undefined);
    this.playBackground();
    if (this.song && !this.song.voice) this.beginSong(this.song);
  }

  /** The app went into the background, or came back. Everything stops where it is, and carries on from there. */
  setAway(away: boolean): void {
    this.away = away;
    if (away) this.context?.suspend().catch(() => undefined);
    else this.wake();
  }

  /** The background the screen wants, or null for a quiet one. */
  setPlace(place: BackgroundName | null): void {
    this.place = place;
    this.playBackground();
  }

  /** Call when a switch in Settings changes. */
  switched(): void {
    if (!this.browser.isOn("music")) this.stopSong();
    if (!this.browser.isOn("effects")) this.endEffect();
    if (!this.browser.isOn("page")) this.endPage();
    this.tapped();
    this.playBackground();
  }

  /** Fetches the song ahead of the tap that starts it. */
  prepareSong(): void {
    if (this.browser.isOn("music")) this.file(SONG).catch(() => undefined);
  }

  /** Plays the opening song to its end. Before the first tap, it waits for it. */
  playSong(): void {
    if (this.song || !this.browser.isOn("music")) return;
    this.song = { voice: null };
    if (this.context) this.beginSong(this.song);
  }

  stopSong(): void {
    if (!this.song) return;
    const { voice } = this.song;
    this.song = null;
    if (voice) this.fadeOut(voice, FADES.song);
    this.tell();
  }

  /** Plays an effect now, or not at all. The one before it fades out. */
  playEffect(name: EffectName): void {
    if (this.context?.state === "running") this.beginEffect(name, EFFECT_TOO_LATE);
  }

  /** Fetches the doors' sound ahead of the tap that opens them. */
  prepareDoors(name: DoorsName): void {
    if (this.browser.isOn("effects")) this.file(name).catch(() => undefined);
  }

  /** The guild doors open. In the morning, call from the tap itself: it may be the first, with the audio still waking up. */
  playDoors(name: DoorsName): void {
    if (this.context && !this.away) this.beginEffect(name, DOORS_TOO_LATE);
  }

  /** Fetches the page's sound, so it's there for a first tap that turns one. */
  preparePage(): void {
    if (this.browser.isOn("page")) this.file(PAGE).catch(() => undefined);
  }

  /** A page turns. Its sound plays beside the others, and the page before it goes quiet. */
  playPage(): void {
    if (!this.context || this.away || !this.browser.isOn("page")) return;
    this.endPage();
    const page: { voice: Voice | null } = { voice: null };
    this.page = page;
    const asked = this.browser.now();
    this.sound(PAGE).then(
      (buffer) => {
        if (this.page === page && this.browser.now() - asked <= PAGE_TOO_LATE) page.voice = this.start(buffer);
      },
      () => undefined,
    );
  }

  /** True while the opening song can be heard. */
  songPlaying = (): boolean => this.song?.voice != null;

  /** Tells `listener` when the song starts and ends. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  private tell(): void {
    this.listeners.forEach((listener) => listener());
  }

  private wake(): void {
    // Without a tap a browser may refuse. The next tap asks again.
    if (this.context && !this.away && this.context.state !== "running") this.context.resume().catch(() => undefined);
  }

  private playBackground(): void {
    const name = this.context && this.browser.isOn("background") ? this.place : null;
    if ((this.background?.name ?? null) === name) return;
    if (this.background?.voice) this.fadeOut(this.background.voice, FADES.background);
    this.background = null;
    if (!name) return;
    const background: { name: BackgroundName; voice: Voice | null } = { name, voice: null };
    this.background = background;
    // Two minutes of sound is big once it's unpacked, so day and night are never both kept.
    if (name !== "library") this.sounds.delete(name === "outdoors-day" ? "outdoors-night" : "outdoors-day");
    this.sound(name).then(
      (buffer) => {
        if (this.background === background) background.voice = this.start(buffer, true);
      },
      () => {
        // The next tap tries again.
        if (this.background === background) this.background = null;
      },
    );
  }

  private beginSong(song: { voice: Voice | null }): void {
    this.sound(SONG).then(
      (buffer) => {
        if (this.song !== song || song.voice) return;
        song.voice = this.start(buffer);
        song.voice.source.onended = () => {
          if (this.song !== song) return;
          this.song = null;
          this.tell();
        };
        this.sounds.delete(SONG);
        this.tell();
      },
      () => {
        if (this.song === song) this.song = null;
      },
    );
  }

  private beginEffect(name: EffectName | DoorsName, tooLate: number): void {
    if (!this.browser.isOn("effects")) return;
    this.endEffect();
    const effect: { voice: Voice | null } = { voice: null };
    this.effect = effect;
    const asked = this.browser.now();
    this.sound(name).then(
      (buffer) => {
        if (this.effect === effect && this.browser.now() - asked <= tooLate) effect.voice = this.start(buffer);
      },
      () => undefined,
    );
  }

  private endEffect(): void {
    if (this.effect?.voice) this.fadeOut(this.effect.voice, FADES.effect);
    this.effect = null;
  }

  private endPage(): void {
    if (this.page?.voice) this.fadeOut(this.page.voice, FADES.effect);
    this.page = null;
  }

  private start(buffer: AudioBuffer, background = false): Voice {
    const context = this.context!;
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = buffer;
    source.connect(volume).connect(context.destination);
    if (background) {
      source.loop = true;
      source.loopStart = BACKGROUND_LOOP.start;
      source.loopEnd = BACKGROUND_LOOP.end;
      volume.gain.setValueAtTime(0, context.currentTime);
      volume.gain.linearRampToValueAtTime(1, context.currentTime + FADES.background);
      source.start(0, BACKGROUND_LOOP.start);
    } else {
      source.start();
    }
    return { source, volume };
  }

  private fadeOut({ source, volume }: Voice, seconds: number): void {
    const now = this.context!.currentTime;
    const level = volume.gain.value;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setValueAtTime(level, now);
    volume.gain.linearRampToValueAtTime(0, now + seconds);
    source.stop(now + seconds);
  }

  /** A sound ready to play. One that failed is asked for again next time. */
  private sound(name: SoundName): Promise<AudioBuffer> {
    return keep(this.sounds, name, async () => {
      const file = await this.file(name);
      // Unpacking a file uses it up.
      this.files.delete(name);
      return this.context!.decodeAudioData(file);
    });
  }

  private file(name: SoundName): Promise<ArrayBuffer> {
    return keep(this.files, name, () => this.browser.load(soundFile(name)));
  }
}

function keep<K, V>(kept: Map<K, Promise<V>>, key: K, make: () => Promise<V>): Promise<V> {
  const had = kept.get(key);
  if (had) return had;
  const made = make();
  kept.set(key, made);
  made.catch(() => {
    if (kept.get(key) === made) kept.delete(key);
  });
  return made;
}
