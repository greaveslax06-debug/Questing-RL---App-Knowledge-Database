"use client";

import { useEffect, useRef, useState } from "react";
import { AVATARS, AVATAR_TEXT, type Avatar, type AvatarLook } from "@/lib/avatars";
import type { CharacterSheet } from "@/lib/types";
import { saveSetting } from "./saveSetting";
import { AvatarArch, AvatarImage, Button, Card, DialogCard, ErrorNotice, Reason, cx } from "./ui";

// Choosing an avatar (R11.3, R13.2): in character creation, at the next visit of a character without
// one, and in Settings. Only here do the avatars have names. The app sends only which one; the server says which look it has.

export const PICK_AN_AVATAR = "Choose who's setting out.";

/** The chosen avatar in a large arch with its name, and the three to choose from. */
export function AvatarPicker(props: { picked: Avatar | null; look: AvatarLook; onPick: (avatar: Avatar) => void }) {
  return (
    <div className="flex w-full flex-col gap-4">
      <AvatarArch avatar={props.picked} look={props.look} className="mx-auto w-3/5" />
      {/* Its height is there before one is picked, so nothing moves. */}
      <div aria-live="polite" className="min-h-14 text-center">
        {props.picked && (
          <>
            <p className="font-display text-xl font-bold text-accent">{AVATAR_TEXT[props.picked].name}</p>
            <p className="text-quiet">{AVATAR_TEXT[props.picked].line}</p>
          </>
        )}
      </div>
      <div role="group" aria-label="Avatars" className="grid grid-cols-3 gap-2">
        {AVATARS.map((avatar) => {
          const picked = props.picked === avatar;
          return (
            <button
              key={avatar}
              type="button"
              aria-pressed={picked}
              onClick={() => props.onPick(avatar)}
              className={cx(
                "relative aspect-portrait overflow-hidden rounded border transition",
                picked ? "border-accent glow" : "border-frame hover:border-accent",
              )}
            >
              <Portrait avatar={avatar} look={props.look} />
              <span
                className={cx(
                  "absolute inset-x-0 bottom-0 bg-linear-to-t from-background from-40% to-transparent pt-4 pb-1.5 font-medium",
                  picked ? "text-accent" : "text-foreground",
                )}
              >
                {AVATAR_TEXT[avatar].name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Head and shoulders, as wide as its frame. */
function Portrait({ avatar, look }: { avatar: Avatar; look: AvatarLook }) {
  return <AvatarImage avatar={avatar} look={look} alt="" className="head-and-shoulders" />;
}

const saveAvatar = (avatar: Avatar) => saveSetting("/api/character/avatar", { avatar });

/**
 * Asks a character without an avatar to pick one: R13.2 emptied every pick. It can't be put away, so it's here again at
 * the next visit if the app was closed first.
 */
export function AvatarQuestion({ look, onUpdate }: { look: AvatarLook; onUpdate: (sheet: CharacterSheet) => void }) {
  const [picked, setPicked] = useState<Avatar | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => card.current?.focus(), []);

  async function save() {
    if (!picked) {
      setError(PICK_AN_AVATAR);
      return;
    }
    setSaving(true);
    setError(null);
    const saved = await saveAvatar(picked);
    if (saved.ok) {
      onUpdate(saved.response.character);
      return;
    }
    setError(saved.message);
    setSaving(false);
  }

  return (
    <DialogCard ref={card} labelledBy="avatar-title" describedBy="avatar-detail">
      <h2 id="avatar-title" className="text-3xl font-bold">
        Who&apos;s setting out?
      </h2>
      <p id="avatar-detail" className="text-sm text-quiet">
        Switch any time in Settings.
      </p>
      <AvatarPicker
        picked={picked}
        look={look}
        onPick={(avatar) => {
          setPicked(avatar);
          setError(null);
        }}
      />
      <ErrorNotice>{error}</ErrorNotice>
      <Button size="lg" onClick={() => void save()} disabled={saving} className="w-full">
        {saving ? "Saving…" : "Continue"}
      </Button>
    </DialogCard>
  );
}

/** The avatar in Settings, where it can be switched at any time. */
export function YourAvatar(props: { avatar: Avatar; look: AvatarLook; onUpdate: (sheet: CharacterSheet) => void }) {
  /** The one picked in the open form. Null while it's closed. */
  const [picked, setPicked] = useState<Avatar | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function close(message: string | null) {
    setPicked(null);
    setError(null);
    setNotice(message);
  }

  async function save(avatar: Avatar) {
    setSaving(true);
    setError(null);
    const saved = await saveAvatar(avatar);
    setSaving(false);
    if (!saved.ok) {
      setError(saved.message);
      return;
    }
    close(saved.response.outcome === "SAVED" ? "Saved." : "Nothing changed.");
    props.onUpdate(saved.response.character);
  }

  return (
    <Card className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-3">
        {!picked && (
          <span className="aspect-portrait w-1/4 shrink-0 overflow-hidden rounded border border-frame">
            <Portrait avatar={props.avatar} look={props.look} />
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">Your avatar</h2>
          {!picked && (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => {
                setNotice(null);
                setPicked(props.avatar);
              }}
            >
              Change
            </Button>
          )}
        </div>
      </div>
      {notice && (
        <p role="status" className="text-quiet">
          {notice}
        </p>
      )}
      {picked && (
        <>
          <Reason why="It's only a look. Your level, title and quests stay the same." className="text-quiet">
            Switch as often as you like.
          </Reason>
          <AvatarPicker picked={picked} look={props.look} onPick={setPicked} />
          <ErrorNotice>{error}</ErrorNotice>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => close(null)}>
              Cancel
            </Button>
            <Button onClick={() => void save(picked)} disabled={saving} className="flex-1">
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
