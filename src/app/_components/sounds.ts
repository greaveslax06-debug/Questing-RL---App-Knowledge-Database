"use client";

import { soundSwitches } from "@/lib/sound";
import { SoundPlayer } from "@/lib/soundPlayer";

// The app's one sound player, and the switches from Settings (R12.4). It makes no sound until
// SoundStage (Sound.tsx) passes on the first tap.

export const switches = soundSwitches(() => (typeof window === "undefined" ? null : window.localStorage));

type WithAudioSession = Navigator & { audioSession?: { type: string } };

export const sounds = new SoundPlayer({
  createContext: () => {
    // On an iPhone, this plays along with the player's own music instead of stopping it.
    const { audioSession } = navigator as WithAudioSession;
    if (audioSession) audioSession.type = "ambient";
    return new AudioContext();
  },
  load: async (file) => {
    const res = await fetch(file);
    if (!res.ok) throw new Error(`${file} didn't load`);
    return res.arrayBuffer();
  },
  isOn: switches.isOn,
  now: () => performance.now(),
});
