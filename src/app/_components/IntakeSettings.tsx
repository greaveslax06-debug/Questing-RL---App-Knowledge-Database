"use client";

import { useState } from "react";
import {
  FREQUENCY_LABELS,
  LIMITATION_LABELS,
  LIMITATION_NOTE,
  SEX_LABELS,
  weightFromKg,
  type IntakeChange,
} from "@/lib/intake";
import type { CharacterSheet, IntakeView, SettingsResponse } from "@/lib/types";
import {
  INTAKE_SCREENS,
  INTAKE_SCREEN_TITLES,
  IntakeFields,
  draftFromAnswers,
  readScreen,
  useDeviceWeightUnit,
  type IntakeScreen,
} from "./IntakeFields";
import { saveSetting } from "./saveSetting";
import { useSkillCatalog } from "./SkillChooser";
import { WaitingRow } from "./WaitingRow";
import { Button, Card, ErrorNotice, Panel } from "./ui";

// The intake after character creation: the card for characters made before it, and the
// answers on the Settings screen, where each can be changed and the optional ones deleted.

/** Saves intake answers. */
export const saveIntake = (change: IntakeChange) => saveSetting("/api/character/intake", change);

/** Shown until a character made before the intake answers it. It never blocks play. */
export function IntakeCard() {
  return (
    <WaitingRow
      icon="writing"
      title="Complete your character"
      line="A few questions, so your training fits you. Answer whenever you're ready."
      action="Begin"
      href="/complete-character"
    />
  );
}

const NOT_ANSWERED = "Not answered";

/** The answers in settings, closed by default because some are personal. */
export function YourAnswers({ intake, onUpdate }: { intake: IntakeView; onUpdate: (sheet: CharacterSheet) => void }) {
  const unit = useDeviceWeightUnit();
  const [editing, setEditing] = useState<IntakeScreen | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const a = intake.answers;

  async function remove(change: IntakeChange) {
    setError(null);
    setNotice(null);
    setBusy(true);
    const result = await saveIntake(change);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setNotice("Deleted.");
    onUpdate(result.response.character);
  }

  function saved(response: SettingsResponse) {
    setEditing(null);
    setNotice(response.outcome === "SAVED" ? "Saved. It counts from today on." : "Nothing changed.");
    onUpdate(response.character);
  }

  const rows: Record<IntakeScreen, { label: string; value: string | null; onDelete?: () => void }[]> = {
    about: [
      { label: "Birth year", value: a.birthYear === null ? null : String(a.birthYear) },
      { label: "Sex", value: a.sex && SEX_LABELS[a.sex], onDelete: () => remove({ sex: null }) },
      {
        label: "Weight",
        value: a.weightKg === null ? null : `${weightFromKg(a.weightKg, unit)} ${unit}`,
        onDelete: () => remove({ weight: null }),
      },
    ],
    active: [
      { label: "Strength training", value: a.strengthFrequency && FREQUENCY_LABELS[a.strengthFrequency] },
      { label: "Cardio", value: a.cardioFrequency && FREQUENCY_LABELS[a.cardioFrequency] },
      {
        label: "Limits on exercise",
        value: a.exerciseLimitation && LIMITATION_LABELS[a.exerciseLimitation],
        onDelete: () => remove({ exerciseLimitation: null }),
      },
    ],
    interests: [{ label: "Interests", value: a.interests.join(", ") }],
  };

  return (
    <Card as="details" className="text-sm">
      <summary className="cursor-pointer font-semibold">Your answers</summary>
      <div className="mt-3 flex flex-col gap-5">
        <p className="text-quiet">
          Only you can see these. A changed answer counts from today on, and past days stay as they were.
        </p>
        {notice && <p role="status">{notice}</p>}
        <ErrorNotice>{error}</ErrorNotice>
        {INTAKE_SCREENS.map((screen) => (
          <section key={screen} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">{INTAKE_SCREEN_TITLES[screen]}</h3>
              {editing === null && (
                <Button
                  variant="secondary"
                  size="xs"
                  aria-label={`Change: ${INTAKE_SCREEN_TITLES[screen]}`}
                  onClick={() => {
                    setNotice(null);
                    setError(null);
                    setEditing(screen);
                  }}
                >
                  Change
                </Button>
              )}
            </div>
            {editing === screen ? (
              <AnswersEditor screen={screen} intake={intake} onCancel={() => setEditing(null)} onSaved={saved} />
            ) : (
              <dl className="flex flex-col gap-1">
                {rows[screen].map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-3">
                    <dt className="text-quiet">{row.label}</dt>
                    <dd className="flex items-baseline gap-3 text-right">
                      {row.value || NOT_ANSWERED}
                      {row.value && row.onDelete && (
                        <Button
                          variant="quietLink"
                          disabled={busy}
                          aria-label={`Delete: ${row.label}`}
                          onClick={row.onDelete}
                        >
                          Delete
                        </Button>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {editing !== screen && screen === "active" && a.exerciseLimitation === "YES" && (
              <p className="text-quiet">{LIMITATION_NOTE}</p>
            )}
          </section>
        ))}
      </div>
    </Card>
  );
}

function AnswersEditor(props: {
  screen: IntakeScreen;
  intake: IntakeView;
  onCancel: () => void;
  onSaved: (response: SettingsResponse) => void;
}) {
  const { screen, intake } = props;
  const unit = useDeviceWeightUnit();
  const { catalog, error: catalogError } = useSkillCatalog();
  const [draft, setDraft] = useState(() => draftFromAnswers(intake.answers, unit));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setError(null);
    const read = readScreen(screen, draft, intake.birthYears, unit);
    if (!read.ok) {
      setError(read.message);
      return;
    }
    setSaving(true);
    const result = await saveIntake(read.answers);
    if (result.ok) {
      props.onSaved(result.response);
      return;
    }
    setError(result.message);
    setSaving(false);
  }

  return (
    <Panel className="flex flex-col gap-5">
      <IntakeFields screen={screen} draft={draft} onChange={setDraft} interests={catalog?.interests ?? null} />
      <ErrorNotice>{error ?? (screen === "interests" ? catalogError : null)}</ErrorNotice>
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
