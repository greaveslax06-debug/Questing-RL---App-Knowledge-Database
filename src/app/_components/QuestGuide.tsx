"use client";

import { useEffect, useRef, useState } from "react";
import type { CharacterResponse, CharacterSheet } from "@/lib/types";
import { MomentDialog, type MomentContent } from "./ui";

// The short walkthrough on modifying and creating quests (docs/LEVEL_UNLOCKS.md, Level 2). It
// shows once per character, the first time they open the quest log or create a quest from
// Level 2 on. The server remembers that it was finished.

function steps(xp: number): MomentContent[] {
  return [
    {
      icon: "📜",
      eyebrow: "A new power",
      title: "Shape your quests",
      detail: "Every quest card now has a Modify button.",
      lines: ["Change its activity, version or target until it's the quest you want."],
    },
    {
      icon: "⚖️",
      eyebrow: "What it pays",
      title: `A flat ${xp} XP`,
      detail: "That's the reward for any quest you've changed.",
      lines: ["Take a card as it was dealt to earn the XP on its ribbon.", "Changed your mind? Reset card brings the original back."],
    },
    {
      icon: "🧭",
      eyebrow: "Choose your path",
      title: "Create a quest",
      detail: "Tap an attribute or a skill on your character sheet.",
      lines: ["You'll be dealt cards for just that, ready for your first open quest slot."],
    },
  ];
}

export function QuestGuide({ xp, onDone }: { xp: number; onDone: (sheet: CharacterSheet) => void }) {
  const [index, setIndex] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const all = steps(xp);

  useEffect(() => {
    button.current?.focus();
  }, [index]);

  async function finish() {
    setIndex(all.length);
    try {
      const res = await fetch("/api/quests/guide", { method: "POST" });
      if (res.ok) onDone(((await res.json()) as CharacterResponse).character);
    } catch {
      // Not saved, so it shows again next time.
    }
  }

  const step = all.at(index);
  if (!step) return null;
  const last = index === all.length - 1;
  return (
    <MomentDialog
      moment={step}
      momentKey={`guide-${index}`}
      counter={`${index + 1} of ${all.length}`}
      actionLabel={last ? "Onward" : "Continue"}
      onAction={() => (last ? void finish() : setIndex(index + 1))}
      buttonRef={button}
    />
  );
}
