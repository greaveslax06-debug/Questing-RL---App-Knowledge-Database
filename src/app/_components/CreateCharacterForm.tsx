"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CHARACTER_NAME_MAX_LENGTH, MAX_STARTER_SKILLS, createCharacterInput } from "@/lib/character";
import type { Avatar } from "@/lib/avatars";
import { CATEGORIES } from "@/lib/categories";
import { formatTimeZone } from "@/lib/format";
import { refillStarterPicks, starterSuggestions, type IntakeChange } from "@/lib/intake";
import type { ApiError, YearRange } from "@/lib/types";
import { AvatarPicker, PICK_AN_AVATAR } from "./AvatarPicker";
import { SleepLength, TimeField, detectTimeZone } from "./DayFields";
import {
  EMPTY_DRAFT,
  INTAKE_SCREENS,
  INTAKE_SCREEN_TITLES,
  IntakeFields,
  StepButtons,
  readScreen,
  useDeviceWeightUnit,
  type IntakeScreen,
} from "./IntakeFields";
import { SkillChooser, skillNames, useSkillCatalog } from "./SkillChooser";
import { Card, Chip, Eyebrow, Input, GameIcon, InlineIcon, cx } from "./ui";

// Six short steps: avatar and name, the three intake screens, starter skills, your day. Every question
// says why it's asked (docs/CHARACTER_CREATION.md, Design Rules). The server checks
// everything again.

const STEPS = ["name", ...INTAKE_SCREENS, "skills", "day"] as const;
type Step = (typeof STEPS)[number];
const STEP_TITLES: Record<Step, string> = {
  name: "Avatar and name",
  ...INTAKE_SCREEN_TITLES,
  skills: "Starter skills",
  day: "Your day",
};

const isIntakeScreen = (step: Step): step is IntakeScreen => (INTAKE_SCREENS as readonly string[]).includes(step);

export function CreateCharacterForm({ birthYears }: { birthYears: YearRange }) {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [name, setName] = useState("");
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  /** The checked answers of each intake screen passed so far. */
  const [intake, setIntake] = useState<IntakeChange>({});
  const deviceUnit = useDeviceWeightUnit();
  const [picks, setPicks] = useState<string[]>([]);
  /** The starter skills the interests last pre-filled. */
  const [prefilled, setPrefilled] = useState<string[]>([]);
  const [timeZone, setTimeZone] = useState("");
  const [bedtime, setBedtime] = useState("23:00");
  const [wakeTime, setWakeTime] = useState("07:00");
  const { catalog, error: catalogError } = useSkillCatalog();
  const [formError, setError] = useState<string | null>(null);
  const error = formError ?? catalogError;
  const [saving, setSaving] = useState(false);

  const trimmedName = name.trim();
  const interestOptions = catalog ? CATEGORIES.flatMap((c) => catalog.interests[c]) : [];
  const toChoose = starterSuggestions(interestOptions, draft.interests).toChoose;
  const togglePick = (id: string) =>
    setPicks(picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id].slice(0, MAX_STARTER_SKILLS));

  function next() {
    setError(null);
    if (step === "name" && avatar === null) {
      setError(PICK_AN_AVATAR);
      return;
    }
    if (step === "name" && trimmedName.length === 0) {
      setError("Your character needs a name.");
      return;
    }
    if (isIntakeScreen(step)) {
      const read = readScreen(step, draft, birthYears, deviceUnit);
      if (!read.ok) {
        setError(read.message);
        return;
      }
      setIntake({ ...intake, ...read.answers });
    }
    if (step === "interests") {
      const suggested = starterSuggestions(interestOptions, draft.interests).prefilled;
      setPicks(refillStarterPicks(picks, prefilled, suggested, MAX_STARTER_SKILLS));
      setPrefilled(suggested);
    }
    if (step === "skills" && picks.length === 0) {
      setError("Choose at least one starter skill.");
      return;
    }
    if (step === "skills" && !timeZone) setTimeZone(detectTimeZone() ?? "UTC");
    goTo(stepIndex + 1);
  }

  function goTo(index: number) {
    setError(null);
    setStepIndex(index);
    window.scrollTo(0, 0);
  }

  async function submit() {
    setError(null);
    const input = {
      avatar,
      name,
      intake,
      starterSkillIds: picks,
      timeZone,
      bedtime,
      wakeTime,
    };
    const parsed = createCharacterInput.safeParse(input);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Some details need another look.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (res.ok || res.status === 409) {
        // 409: a character already exists, so the sheet is where they belong.
        router.replace("/");
        router.refresh();
        return;
      }
      const body = (await res.json().catch(() => null)) as ApiError | null;
      setError(body?.error.message ?? "Something went wrong saving your character. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Eyebrow strong>
          Step {stepIndex + 1} of {STEPS.length}: {STEP_TITLES[step]}
        </Eyebrow>
        <h1 className={cx("text-4xl font-bold", step === "name" && "text-center")}>
          {step === "name" ? "Who's setting out?" : "Create your character"}
        </h1>
      </header>

      {step === "name" && (
        <section className="flex flex-col gap-2">
          <AvatarPicker
            picked={avatar}
            look={1}
            onPick={(next) => {
              setAvatar(next);
              setError(null);
            }}
          />
          <p className="text-sm text-quiet">
            Your avatar stands on your character sheet. It&apos;s only a look, and you can switch any time in Settings.
          </p>
          <label htmlFor="name" className="mt-2 font-semibold">
            Character name
          </label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={CHARACTER_NAME_MAX_LENGTH}
            autoComplete="nickname"
            onKeyDown={(e) => e.key === "Enter" && next()}
          />
        </section>
      )}

      {isIntakeScreen(step) && (
        <IntakeFields screen={step} draft={draft} onChange={setDraft} interests={catalog?.interests ?? null} />
      )}

      {step === "skills" && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="text-xl font-semibold">Choose your starter skills</h2>
            <p className="text-sm text-quiet">
              Pick 1 to {MAX_STARTER_SKILLS} skills you want to master, from any part of life. Your quests
              are drawn from them first. Any slots you leave open can be filled later, whenever
              you&apos;re ready.
            </p>
          </div>
          {catalog && (
            <>
              <Card className="flex flex-col gap-2">
                <p className="text-sm font-semibold">
                  Your skills ({picks.length} of {MAX_STARTER_SKILLS})
                </p>
                {picks.length === 0 ? (
                  <p className="text-sm text-quiet">None chosen yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {skillNames(catalog, picks).map((s) => (
                      <Chip key={s.id} selected onClick={() => togglePick(s.id)} aria-label={`Remove ${s.name}`}>
                        {s.name}
                        <GameIcon name="close" className="ml-1.5 inline-block size-text align-text-bottom" />
                      </Chip>
                    ))}
                  </div>
                )}
                {picks.some((id) => prefilled.includes(id)) && (
                  <p className="text-sm text-quiet">We started you off from your interests. Tap any to remove it.</p>
                )}
              </Card>
              {toChoose.length > 0 && (
                <Card className="flex flex-col gap-3">
                  <div>
                    <p className="text-sm font-semibold">From your interests</p>
                    <p className="text-sm text-quiet">Tap the ones you do, or want to start.</p>
                  </div>
                  {toChoose.map((interest) => (
                    <div key={interest.name} className="flex flex-col gap-2">
                      <p className="text-sm text-quiet">{interest.name}</p>
                      <div className="flex flex-wrap gap-2">
                        {interest.skills.map((s) => {
                          const selected = picks.includes(s.id);
                          return (
                            <Chip
                              key={s.id}
                              selected={selected}
                              aria-pressed={selected}
                              disabled={!selected && picks.length >= MAX_STARTER_SKILLS}
                              onClick={() => togglePick(s.id)}
                            >
                              {selected && <InlineIcon name="check" />}
                              {s.name}
                            </Chip>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </Card>
              )}
              <SkillChooser catalog={catalog} selected={picks} max={MAX_STARTER_SKILLS} onToggle={togglePick} />
            </>
          )}
          {!catalog && !error && <p className="text-quiet">Gathering the skill scrolls…</p>}
        </section>
      )}

      {step === "day" && (
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <p className="font-semibold">Your time zone</p>
            <p>{formatTimeZone(timeZone)}</p>
            <p className="text-sm text-quiet">
              Each day of your adventure runs from midnight to midnight, local time. This comes from
              your device and keeps up with you when you travel.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-semibold">Your usual sleep</p>
            <p className="text-sm text-quiet">
              Your standing target for rest. It doesn&apos;t change when your day begins, and you can
              change it later.
            </p>
            <div className="flex gap-4">
              <TimeField id="bedtime" label="Bedtime" value={bedtime} onChange={setBedtime} />
              <TimeField id="wakeTime" label="Wake time" value={wakeTime} onChange={setWakeTime} />
            </div>
            <SleepLength bedtime={bedtime} wakeTime={wakeTime} />
          </div>
        </section>
      )}

      <StepButtons
        error={error}
        onBack={stepIndex > 0 ? () => goTo(stepIndex - 1) : null}
        next={step !== "day" ? "Continue" : saving ? "Forging your character…" : "Begin the adventure"}
        onNext={step === "day" ? submit : next}
        busy={saving}
      />
    </div>
  );
}
