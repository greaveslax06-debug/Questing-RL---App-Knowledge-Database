"use client";

import { useState, type ReactNode } from "react";
import { formatGameDate } from "@/lib/format";
import type { ApiError, CharacterResponse, CharacterSheet, SkillSlotView } from "@/lib/types";
import type { SheetUpdate } from "./SheetScreen";
import { SkillChooser, skillNames, useSkillCatalog } from "./SkillChooser";
import { Button, Chip, ErrorNotice, Panel, InlineIcon, Reason } from "./ui";

// Choosing a skill for a slot: filling an empty one, or swapping the skill in a filled one
// (docs/LEVEL_UNLOCKS.md, Skill slots). Both suggest what the player has been logging.

type FormProps = { skillSlots: CharacterSheet["skillSlots"]; onCancel: () => void; onSaved: SheetUpdate };

/** Sends the chosen skill for a slot. POST fills an empty slot, PATCH swaps a filled one. */
function useSaveSlot(method: "POST" | "PATCH", slotIndex: number, onSaved: SheetUpdate) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(skillId: string) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/skill-slots", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotIndex, skillId }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        onSaved(body.character, body.events);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return { save, saving, error };
}

/** The suggestions and the skill picker, with whatever buttons the form needs under them. */
function ChooseSkill(props: {
  title: string;
  skillSlots: CharacterSheet["skillSlots"];
  picked: string | null;
  onPick: (picked: { id: string; name: string } | null) => void;
  children: ReactNode;
}) {
  const { skillSlots, picked, onPick } = props;
  const { catalog, error } = useSkillCatalog();
  const slotted = new Set(skillSlots.slots.map((s) => s.skillId));
  const toggle = (id: string, name: string) => onPick(picked === id ? null : { id, name });
  return (
    <Panel className="flex flex-col gap-3">
      <p className="text-lg font-semibold">{props.title}</p>
      {skillSlots.suggested.length > 0 && (
        <div role="group" aria-label="Suggested skills" className="flex flex-col gap-2">
          <p className="text-sm font-semibold">You&apos;ve been practicing these</p>
          <div className="flex flex-wrap gap-2">
            {skillSlots.suggested.map(({ id, name }) => (
              <Chip key={id} selected={picked === id} aria-pressed={picked === id} onClick={() => toggle(id, name)}>
                {picked === id && <InlineIcon name="check" />}
                {name}
              </Chip>
            ))}
          </div>
        </div>
      )}
      {catalog ? (
        <SkillChooser
          catalog={catalog}
          selected={picked ? [picked] : []}
          unavailable={slotted}
          max={1}
          onToggle={(id) => toggle(id, skillNames(catalog, [id])[0].name)}
        />
      ) : (
        <p className="text-sm text-quiet">{error ?? "Gathering the skill scrolls…"}</p>
      )}
      {props.children}
    </Panel>
  );
}

export function FillSlot({ slotIndex, skillSlots, onCancel, onSaved }: FormProps & { slotIndex: number }) {
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const { save, saving, error } = useSaveSlot("POST", slotIndex, onSaved);
  return (
    <ChooseSkill title="Choose a skill for this slot" skillSlots={skillSlots} picked={picked?.id ?? null} onPick={setPicked}>
      <ErrorNotice>{error}</ErrorNotice>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onCancel} className="text-sm">
          Not now
        </Button>
        <Button onClick={() => picked && save(picked.id)} disabled={!picked || saving} className="flex-1 text-sm">
          {saving ? "Saving…" : "Train this skill"}
        </Button>
      </div>
    </ChooseSkill>
  );
}

/** Choose the new skill, then confirm: the slot can't be swapped again for a while. */
export function SwapSlot({ skill, skillSlots, onCancel, onSaved }: FormProps & { skill: SkillSlotView }) {
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const { save, saving, error } = useSaveSlot("PATCH", skill.slotIndex, onSaved);

  if (confirming && picked) {
    return (
      <Panel tone="accent" className="flex flex-col gap-3">
        <p className="font-semibold">
          Swap {skill.name} for {picked.name}?
        </p>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          <li>You can swap this slot again in {skillSlots.swapDays} days.</li>
          <li>
            <Reason why="It's out of sight until it's back in a slot.">{skill.name} keeps its mastery and still grows.</Reason>
          </li>
          <li>
            <Reason why="Cards for it that you haven't picked make way for others.">Its accepted quests stay.</Reason>
          </li>
        </ul>
        <ErrorNotice>{error}</ErrorNotice>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setConfirming(false)} disabled={saving} className="text-sm">
            Back
          </Button>
          <Button onClick={() => save(picked.id)} disabled={saving} className="flex-1 text-sm">
            {saving ? "Swapping…" : `Swap to ${picked.name}`}
          </Button>
        </div>
      </Panel>
    );
  }
  return (
    <ChooseSkill title={`Swap ${skill.name} for another skill`} skillSlots={skillSlots} picked={picked?.id ?? null} onPick={setPicked}>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onCancel} className="text-sm">
          Keep {skill.name}
        </Button>
        <Button onClick={() => setConfirming(true)} disabled={!picked} className="flex-1 text-sm">
          Continue
        </Button>
      </div>
    </ChooseSkill>
  );
}

/** The way into a swap, or when the slot's next one opens. */
export function SwapOption({ skill, disabled, onSwap }: { skill: SkillSlotView; disabled: boolean; onSwap: () => void }) {
  if (skill.nextSwapOn !== null) {
    return <p className="text-center text-sm text-balance text-quiet">You can swap this slot again on {formatGameDate(skill.nextSwapOn)}.</p>;
  }
  return (
    <Button
      variant="secondary"
      onClick={onSwap}
      disabled={disabled}
      aria-label={`Swap ${skill.name} for another skill`}
      className="w-full"
    >
      Swap skill
    </Button>
  );
}
