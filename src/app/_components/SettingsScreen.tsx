"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { daySettingsInput } from "@/lib/character";
import { formatTimeOfDay, formatTimeZone } from "@/lib/format";
import type { ApiError, CharacterSheet, DayView, SettingsOutcome, SettingsResponse } from "@/lib/types";
import { YourAvatar } from "./AvatarPicker";
import { SleepLength, TimeField } from "./DayFields";
import { IntakeCard, YourAnswers } from "./IntakeSettings";
import { SheetScreen } from "./SheetScreen";
import { SoundSettings } from "./Sound";
import { YourActivities } from "./YourActivities";
import { Button, Card, ErrorNotice, Panel, Reason } from "./ui";

// Settings: the avatar, the player's own activities, the sleep schedule, sound and the intake answers.
// The account options (signing out) come from the page, because they run on the server.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh. */
export function SettingsScreen() {
  return <SettingsVisit key={useRouter().bfcacheId} />;
}

function SettingsVisit() {
  return (
    <SheetScreen loading="Finding your settings…">
      {(sheet, onUpdate) => (
        <div className="flex flex-col gap-5">
          {sheet.avatar && <YourAvatar avatar={sheet.avatar} look={sheet.look} onUpdate={onUpdate} />}
          <YourActivities canCreateQuests={sheet.modifyQuests.attributeKinds.length > 0} onUpdate={onUpdate} />
          <YourDay day={sheet.day} onUpdate={onUpdate} />
          <SoundSettings />
          {sheet.intake.complete ? <YourAnswers intake={sheet.intake} onUpdate={onUpdate} /> : <IntakeCard />}
        </div>
      )}
    </SheetScreen>
  );
}

const SETTINGS_NOTICES: Record<SettingsOutcome, string> = {
  SAVED: "Saved.",
  NOTHING_CHANGED: "Nothing changed.",
};

function YourDay({ day, onUpdate }: { day: DayView; onUpdate: (sheet: CharacterSheet) => void }) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function saved(response: SettingsResponse) {
    setEditing(false);
    setNotice(SETTINGS_NOTICES[response.outcome]);
    onUpdate(response.character);
  }

  return (
    <Card className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Your day</h2>
        {!editing && (
          <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              setNotice(null);
              setEditing(true);
            }}
          >
            Change sleep
          </Button>
        )}
      </div>
      <p className="text-quiet">
        Sleep {formatTimeOfDay(day.bedtime)} to {formatTimeOfDay(day.wakeTime)}, {formatTimeZone(day.timeZone)}
      </p>
      {notice && <p role="status" className="text-quiet">{notice}</p>}
      {editing && <SleepEditor day={day} onCancel={() => setEditing(false)} onSaved={saved} />}
    </Card>
  );
}

function SleepEditor(props: {
  day: DayView;
  onCancel: () => void;
  onSaved: (response: SettingsResponse) => void;
}) {
  const [bedtime, setBedtime] = useState(props.day.bedtime);
  const [wakeTime, setWakeTime] = useState(props.day.wakeTime);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setError(null);
    const parsed = daySettingsInput.safeParse({ bedtime, wakeTime });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Some details need another look.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/character/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await res.json().catch(() => null)) as SettingsResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onSaved(body);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <Panel className="flex flex-col gap-3">
      <Reason why="Your day always begins at midnight, in the time zone of your device." className="text-quiet">
        Your usual sleep. It applies straight away.
      </Reason>
      <div className="flex gap-4">
        <TimeField id="settingsBedtime" label="Bedtime" value={bedtime} onChange={setBedtime} />
        <TimeField id="settingsWakeTime" label="Wake time" value={wakeTime} onChange={setWakeTime} />
      </div>
      <SleepLength bedtime={bedtime} wakeTime={wakeTime} />
      <ErrorNotice>{error}</ErrorNotice>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={props.onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving} className="flex-1">
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </Panel>
  );
}
