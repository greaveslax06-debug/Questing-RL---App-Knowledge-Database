"use client";

import { useEffect, useRef, useState } from "react";
import type { CharacterResponse, CharacterSheet } from "@/lib/types";
import { MomentDialog, type MomentContent } from "./ui";

// The short walkthrough on modifying and creating quests (docs/LEVEL_UNLOCKS.md, Level 2). It
// shows once per character, the first time they open the quest log or create a quest from
// Level 2 on. The introduction to Elite quests works the same way, in the quest log from Level 5
// on (docs/QUEST_SYSTEM.md). The server remembers that each was finished.

function steps(xp: number): MomentContent[] {
  return [
    {
      icon: "scroll",
      eyebrow: "A new power",
      title: "Shape your quests",
      detail: "Every quest card now has a Modify button.",
      lines: ["Change its activity or target until it's the quest you want."],
    },
    {
      icon: "scales",
      eyebrow: "What it pays",
      title: `A flat ${xp} XP`,
      detail: "That's the reward for any quest you've changed.",
      lines: ["Take a card as it was dealt to earn the XP on its ribbon.", "Changed your mind? Reset card brings the original back."],
    },
    {
      icon: "compass",
      eyebrow: "Choose your path",
      title: "Create a quest",
      detail: "Tap an attribute or a skill on your character sheet.",
      lines: ["You'll be dealt cards for just that, ready for your first open quest slot."],
    },
  ];
}

function eliteSteps({ days, waitDays, xpMin, xpMax }: NonNullable<CharacterSheet["eliteGuide"]>): MomentContent[] {
  return [
    {
      icon: "swords",
      eyebrow: "A greater trial",
      title: "Elite quests",
      detail: "Bigger goals, in a slot of their own above your Standard quests.",
      lines: [
        "Some ask for sessions, one a day. Others are one big project you build up over days.",
        `Take one as it was dealt to earn ${xpMin} to ${xpMax} XP.`,
      ],
    },
    {
      icon: "hourglass",
      eyebrow: "Take your time",
      title: `${days} days to finish`,
      detail: "The day you accept it doesn't count.",
      lines: [
        "If time runs out, there's no penalty. New cards come straight away.",
        `Finish one, and its slot rests. New cards come ${waitDays} days later.`,
      ],
    },
  ];
}

type OnDone = (sheet: CharacterSheet) => void;

export function QuestGuide({ xp, onDone }: { xp: number; onDone: OnDone }) {
  return <Guide steps={steps(xp)} finishUrl="/api/quests/guide" onDone={onDone} />;
}

export function EliteGuide({ guide, onDone }: { guide: NonNullable<CharacterSheet["eliteGuide"]>; onDone: OnDone }) {
  return <Guide steps={eliteSteps(guide)} finishUrl="/api/quests/guide/elite" onDone={onDone} />;
}

function Guide({ steps: all, finishUrl, onDone }: { steps: MomentContent[]; finishUrl: string; onDone: OnDone }) {
  const [index, setIndex] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    button.current?.focus();
  }, [index]);

  async function finish() {
    setIndex(all.length);
    try {
      const res = await fetch(finishUrl, { method: "POST" });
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
