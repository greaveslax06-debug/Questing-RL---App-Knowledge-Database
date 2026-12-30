"use client";

import { useSyncExternalStore } from "react";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import {
  BIRTH_YEAR_MESSAGE,
  EXERCISE_LIMITATIONS,
  FREQUENCY_LABELS,
  LIMITATION_LABELS,
  LIMITATION_NOTE,
  MAX_INTERESTS,
  SEXES,
  SEX_LABELS,
  TRAINING_FREQUENCIES,
  UNDER_AGE_MESSAGE,
  WEIGHT_UNITS,
  intakeChangeInput,
  weightFromKg,
  weightUnitForLocale,
  type ExerciseLimitation,
  type IntakeChange,
  type Sex,
  type TrainingFrequency,
  type WeightUnit,
} from "@/lib/intake";
import type { InterestsByCategory, IntakeAnswers, YearRange } from "@/lib/types";
import { Button, Chip, ErrorNotice, Input, Notice, Reason, ToggleButton, InlineIcon } from "./ui";

// The three intake screens (docs/CHARACTER_CREATION.md, screens 2 to 4), shared by character
// creation, the "Complete your character" card and settings. Every question says why it's
// asked. The server checks every answer again.

/** The answers as typed, before they're saved. */
export type IntakeDraft = {
  birthYear: string;
  sex: Sex | null;
  /** Null once the player chooses "Prefer not to say". */
  weight: string | null;
  /** Null until changed: the unit then comes from the device's region. */
  weightUnit: WeightUnit | null;
  /** The weight already saved, if any. */
  savedWeightKg: number | null;
  strengthFrequency: TrainingFrequency | null;
  cardioFrequency: TrainingFrequency | null;
  exerciseLimitation: ExerciseLimitation | null;
  interests: string[];
};

export const EMPTY_DRAFT: IntakeDraft = {
  birthYear: "",
  sex: null,
  weight: "",
  weightUnit: null,
  savedWeightKg: null,
  strengthFrequency: null,
  cardioFrequency: null,
  exerciseLimitation: null,
  interests: [],
};

export function draftFromAnswers(a: IntakeAnswers, unit: WeightUnit): IntakeDraft {
  return {
    birthYear: a.birthYear === null ? "" : String(a.birthYear),
    sex: a.sex,
    weight: a.weightKg === null ? "" : String(weightFromKg(a.weightKg, unit)),
    weightUnit: unit,
    savedWeightKg: a.weightKg,
    strengthFrequency: a.strengthFrequency,
    cardioFrequency: a.cardioFrequency,
    exerciseLimitation: a.exerciseLimitation,
    interests: a.interests,
  };
}

/** Whether the weight box still shows the saved weight, in this unit. */
function showsSavedWeight(draft: IntakeDraft, unit: WeightUnit): boolean {
  return draft.savedWeightKg !== null && draft.weight === String(weightFromKg(draft.savedWeightKg, unit));
}

/**
 * Switches the weight unit. A saved weight is converted; a number the player just typed
 * stays as it is, because they're correcting its unit.
 */
function withWeightUnit(draft: IntakeDraft, from: WeightUnit, to: WeightUnit): IntakeDraft {
  if (draft.savedWeightKg === null || !showsSavedWeight(draft, from)) return { ...draft, weightUnit: to };
  return { ...draft, weight: String(weightFromKg(draft.savedWeightKg, to)), weightUnit: to };
}

export const INTAKE_SCREENS = ["about", "active", "interests"] as const;
export type IntakeScreen = (typeof INTAKE_SCREENS)[number];

export const INTAKE_SCREEN_TITLES: Record<IntakeScreen, string> = {
  about: "About you",
  active: "How active are you?",
  interests: "Your interests",
};

const noSubscription = () => () => {};

/** The weight unit the device's region uses. */
export function useDeviceWeightUnit(): WeightUnit {
  return useSyncExternalStore(
    noSubscription,
    () => weightUnitForLocale(navigator.language),
    () => "kg",
  );
}

/** One screen's answers, as the API takes them. */
function screenAnswers(screen: IntakeScreen, draft: IntakeDraft, deviceUnit: WeightUnit): Record<string, unknown> {
  switch (screen) {
    case "about": {
      const text = draft.weight?.trim() ?? "";
      const unit = draft.weightUnit ?? deviceUnit;
      const weight = text === "" ? null : { amount: Number(text.replace(",", ".")), unit };
      return {
        birthYear: Number(draft.birthYear.trim()),
        sex: draft.sex,
        // Left out when it's still the saved weight, so showing it rounded never changes it.
        ...(showsSavedWeight(draft, unit) ? {} : { weight }),
      };
    }
    case "active":
      return {
        strengthFrequency: draft.strengthFrequency,
        cardioFrequency: draft.cardioFrequency,
        exerciseLimitation: draft.exerciseLimitation,
      };
    case "interests":
      return { interests: draft.interests };
  }
}

/** Checks one screen and gives its answers, or the message to show. */
export function readScreen(
  screen: IntakeScreen,
  draft: IntakeDraft,
  birthYears: YearRange,
  deviceUnit: WeightUnit,
): { ok: true; answers: IntakeChange } | { ok: false; message: string } {
  if (screen === "about") {
    if (!/^\d{4}$/.test(draft.birthYear.trim()) || Number(draft.birthYear) < birthYears.earliest) {
      return { ok: false, message: BIRTH_YEAR_MESSAGE };
    }
    if (Number(draft.birthYear) > birthYears.latest) return { ok: false, message: UNDER_AGE_MESSAGE };
  }
  const parsed = intakeChangeInput.safeParse(screenAnswers(screen, draft, deviceUnit));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Some details need another look." };
  return { ok: true, answers: parsed.data };
}

type FieldsProps = { draft: IntakeDraft; onChange: (draft: IntakeDraft) => void };

export function IntakeFields(props: FieldsProps & { screen: IntakeScreen; interests: InterestsByCategory | null }) {
  switch (props.screen) {
    case "about":
      return <AboutFields {...props} />;
    case "active":
      return <ActiveFields {...props} />;
    case "interests":
      return <InterestFields {...props} />;
  }
}

const TARGETS_REASON = "For hydration and nutrition targets later on.";
const TARGETS_WHY = "It doesn't change your training.";

function AboutFields({ draft, onChange }: FieldsProps) {
  const deviceUnit = useDeviceWeightUnit();
  const unit = draft.weightUnit ?? deviceUnit;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="birthYear" className="font-semibold">
          What year were you born?
        </label>
        <p className="text-sm text-quiet">Helps us pace your workouts.</p>
        <Input
          id="birthYear"
          inputMode="numeric"
          maxLength={4}
          placeholder="1990"
          autoComplete="bday-year"
          className="w-28"
          value={draft.birthYear}
          onChange={(e) => onChange({ ...draft, birthYear: e.target.value })}
        />
      </div>

      <Choice
        title="What's your sex? (optional)"
        reason={TARGETS_REASON}
        why={TARGETS_WHY}
        options={SEXES}
        labels={SEX_LABELS}
        value={draft.sex}
        onPick={(sex) => onChange({ ...draft, sex })}
      />

      <div className="flex flex-col gap-2">
        <label htmlFor="weight" className="font-semibold">
          What do you weigh? (optional)
        </label>
        <Reason why={TARGETS_WHY} className="text-sm text-quiet">
          {TARGETS_REASON}
        </Reason>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="weight"
            inputMode="decimal"
            maxLength={6}
            className="w-28"
            value={draft.weight ?? ""}
            onChange={(e) => onChange({ ...draft, weight: e.target.value })}
          />
          {WEIGHT_UNITS.map((u) => (
            <ToggleButton key={u} selected={unit === u} onClick={() => onChange(withWeightUnit(draft, unit, u))}>
              {u}
            </ToggleButton>
          ))}
          <ToggleButton selected={draft.weight === null} onClick={() => onChange({ ...draft, weight: null })}>
            Prefer not to say
          </ToggleButton>
        </div>
      </div>

      <p className="text-sm text-quiet">
        Only you can see these answers. You can change them, or delete the optional ones, in Settings.
      </p>
    </div>
  );
}

function ActiveFields({ draft, onChange }: FieldsProps) {
  return (
    <div className="flex flex-col gap-6">
      <Reason
        why="It tells us how much training is right for you, so your usual workout never counts as too much."
        className="text-sm text-quiet"
      >
        Answer for how things are now.
      </Reason>
      <Choice
        title="How often do you do strength training?"
        reason="Gym, bodyweight or climbing."
        why="It sets where your Strength training starts."
        options={TRAINING_FREQUENCIES}
        labels={FREQUENCY_LABELS}
        value={draft.strengthFrequency}
        onPick={(strengthFrequency) => onChange({ ...draft, strengthFrequency })}
      />
      <Choice
        title="How often do you do cardio?"
        reason="Walking, running, cycling, swimming or sports."
        why="It sets where your Endurance training starts."
        options={TRAINING_FREQUENCIES}
        labels={FREQUENCY_LABELS}
        value={draft.cardioFrequency}
        onPick={(cardioFrequency) => onChange({ ...draft, cardioFrequency })}
      />
      <Choice
        title="Do you have an injury or health condition that limits exercise? (optional)"
        reason="So the quests we suggest stay safe for you."
        options={EXERCISE_LIMITATIONS}
        labels={LIMITATION_LABELS}
        value={draft.exerciseLimitation}
        onPick={(exerciseLimitation) => onChange({ ...draft, exerciseLimitation })}
      />
      {draft.exerciseLimitation === "YES" && (
        <Notice role="status" tone="plain">
          {LIMITATION_NOTE}
        </Notice>
      )}
    </div>
  );
}

function InterestFields({
  draft,
  onChange,
  interests,
}: FieldsProps & { interests: InterestsByCategory | null }) {
  if (!interests) return <p className="text-quiet">Gathering the skill scrolls…</p>;
  // An interest the catalog has since dropped can't be shown, so it doesn't take up a pick.
  const picked = draft.interests.filter((name) => CATEGORIES.some((c) => interests[c].some((o) => o.name === name)));
  const toggle = (name: string) =>
    onChange({ ...draft, interests: picked.includes(name) ? picked.filter((n) => n !== name) : [...picked, name] });
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="font-semibold">What are you into?</p>
        <p className="text-sm text-quiet">
          Pick 1 to {MAX_INTERESTS}. They shape your skills and quests.
        </p>
        <p role="status" className="pt-2 text-sm font-semibold">
          {picked.length} of {MAX_INTERESTS} chosen
        </p>
      </div>
      {CATEGORIES.map((category) => (
        <div key={category} className="flex flex-col gap-2">
          <h3 className="text-lg font-semibold">{CATEGORY_LABELS[category]}</h3>
          <div className="flex flex-wrap gap-2">
            {interests[category].map(({ name }) => {
              const selected = picked.includes(name);
              return (
                <Chip
                  key={name}
                  size="md"
                  selected={selected}
                  aria-pressed={selected}
                  disabled={!selected && picked.length >= MAX_INTERESTS}
                  onClick={() => toggle(name)}
                >
                  {selected && <InlineIcon name="check" />}
                  {name}
                </Chip>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** A question with a few answers, one of which can be chosen. */
function Choice<T extends string>(props: {
  title: string;
  reason: string;
  /** More about it, behind a tap on the reason. */
  why?: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T | null;
  onPick: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">{props.title}</legend>
      {props.why ? (
        <Reason why={props.why} className="text-sm text-quiet">
          {props.reason}
        </Reason>
      ) : (
        <p className="text-sm text-quiet">{props.reason}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {props.options.map((option) => (
          <ToggleButton key={option} selected={props.value === option} onClick={() => props.onPick(option)}>
            {props.labels[option]}
          </ToggleButton>
        ))}
      </div>
    </fieldset>
  );
}

/** An error and the Back and Next buttons under a step. */
export function StepButtons(props: {
  error: string | null;
  onBack: (() => void) | null;
  next: string;
  onNext: () => void;
  busy?: boolean;
}) {
  return (
    <>
      <ErrorNotice>{props.error}</ErrorNotice>
      <div className="flex gap-3">
        {props.onBack && (
          <Button variant="secondary" size="lg" onClick={props.onBack}>
            Back
          </Button>
        )}
        <Button size="lg" onClick={props.onNext} disabled={props.busy} className="flex-1">
          {props.next}
        </Button>
      </div>
    </>
  );
}
