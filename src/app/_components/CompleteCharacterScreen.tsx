"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { IntakeChange } from "@/lib/intake";
import type { YearRange } from "@/lib/types";
import {
  EMPTY_DRAFT,
  INTAKE_SCREENS,
  INTAKE_SCREEN_TITLES,
  IntakeFields,
  StepButtons,
  readScreen,
  useDeviceWeightUnit,
} from "./IntakeFields";
import { saveIntake } from "./IntakeSettings";
import { useSkillCatalog } from "./SkillChooser";
import { Eyebrow, buttonClass } from "./ui";

// The intake for a character made before it: the same three screens as character creation,
// saved together at the end.

export function CompleteCharacterScreen({ birthYears }: { birthYears: YearRange }) {
  // A new visit starts fresh, even though Next.js keeps the page alive in the background.
  return <CompleteCharacterVisit key={useRouter().bfcacheId} birthYears={birthYears} />;
}

function CompleteCharacterVisit({ birthYears }: { birthYears: YearRange }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const screen = INTAKE_SCREENS[index];
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [answers, setAnswers] = useState<IntakeChange>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const deviceUnit = useDeviceWeightUnit();
  const { catalog, error: catalogError } = useSkillCatalog();
  const isLast = index === INTAKE_SCREENS.length - 1;

  function goTo(next: number) {
    setError(null);
    setIndex(next);
    window.scrollTo(0, 0);
  }

  async function next() {
    setError(null);
    const read = readScreen(screen, draft, birthYears, deviceUnit);
    if (!read.ok) {
      setError(read.message);
      return;
    }
    const all = { ...answers, ...read.answers };
    setAnswers(all);
    if (!isLast) {
      goTo(index + 1);
      return;
    }
    setSaving(true);
    const result = await saveIntake(all);
    if (result.ok) {
      router.replace("/");
      return;
    }
    setError(result.message);
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Eyebrow strong>
          Step {index + 1} of {INTAKE_SCREENS.length}: {INTAKE_SCREEN_TITLES[screen]}
        </Eyebrow>
        <h1 className="text-4xl font-bold">Complete your character</h1>
      </header>
      <IntakeFields screen={screen} draft={draft} onChange={setDraft} interests={catalog?.interests ?? null} />
      <StepButtons
        error={error ?? (screen === "interests" ? catalogError : null)}
        onBack={index > 0 ? () => goTo(index - 1) : null}
        next={!isLast ? "Continue" : saving ? "Saving…" : "Save my answers"}
        onNext={next}
        busy={saving}
      />
      <Link href="/" className={buttonClass("quietLink", "md", "self-center")}>
        Not now, back to my character sheet
      </Link>
    </div>
  );
}
