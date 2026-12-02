"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CHARACTER_NAME_MAX_LENGTH, MAX_STARTER_SKILLS, createCharacterInput } from "@/lib/character";
import { formatTimeOfDay } from "@/lib/format";
import type { ApiError } from "@/lib/types";
import { SkillChooser, skillNames, useSkillCatalog } from "./SkillChooser";

// Three short steps: name, starter skills, your day. Every question says why it's asked
// (docs/CHARACTER_CREATION.md, Design Rules). The server checks everything again.

const STEPS = ["Name", "Starter skills", "Your day"] as const;

function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function timeZoneOptions(selected: string): string[] {
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return zones.includes(selected) ? zones : [selected, ...zones];
}

export function CreateCharacterForm() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [picks, setPicks] = useState<string[]>([]);
  const [timeZone, setTimeZone] = useState("");
  const [bedtime, setBedtime] = useState("23:00");
  const [wakeTime, setWakeTime] = useState("07:00");
  const { catalog, error: catalogError } = useSkillCatalog();
  const [formError, setError] = useState<string | null>(null);
  const error = formError ?? catalogError;
  const [saving, setSaving] = useState(false);

  const trimmedName = name.trim();
  const togglePick = (id: string) =>
    setPicks(picks.includes(id) ? picks.filter((p) => p !== id) : [...picks, id].slice(0, MAX_STARTER_SKILLS));

  function next() {
    setError(null);
    if (step === 0 && trimmedName.length === 0) {
      setError("Your character needs a name.");
      return;
    }
    if (step === 1 && picks.length === 0) {
      setError("Choose at least one starter skill.");
      return;
    }
    if (step === 1 && !timeZone) setTimeZone(detectTimeZone());
    setStep(step + 1);
  }

  async function submit() {
    setError(null);
    const input = {
      name,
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
        <p className="text-xs font-semibold uppercase tracking-widest opacity-60">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </p>
        <h1 className="text-2xl font-bold">Create your character</h1>
      </header>

      {step === 0 && (
        <section className="flex flex-col gap-2">
          <label htmlFor="name" className="font-semibold">
            What do they call you, adventurer?
          </label>
          <p className="text-sm opacity-70">Your character&apos;s name appears on your character sheet.</p>
          <input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={CHARACTER_NAME_MAX_LENGTH}
            autoComplete="nickname"
            className="rounded-lg border border-current/30 bg-transparent px-3 py-2"
            onKeyDown={(e) => e.key === "Enter" && next()}
          />
        </section>
      )}

      {step === 1 && (
        <section className="flex flex-col gap-4">
          <div>
            <h2 className="font-semibold">Choose your starter skills</h2>
            <p className="text-sm opacity-70">
              Pick 1 to {MAX_STARTER_SKILLS} skills you want to level, from any part of life. Your quests
              are drawn from them first. Any slots you leave open can be filled later, whenever
              you&apos;re ready.
            </p>
          </div>
          {catalog && (
            <>
              <div className="flex flex-col gap-2 rounded-lg border border-current/20 p-3">
                <p className="text-sm font-semibold">
                  Your skills ({picks.length} of {MAX_STARTER_SKILLS})
                </p>
                {picks.length === 0 ? (
                  <p className="text-sm opacity-70">None chosen yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {skillNames(catalog, picks).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => togglePick(s.id)}
                        aria-label={`Remove ${s.name}`}
                        className="rounded-full border border-foreground bg-foreground px-3 py-1 text-sm text-background"
                      >
                        {s.name} ✕
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <SkillChooser catalog={catalog} selected={picks} max={MAX_STARTER_SKILLS} onToggle={togglePick} />
            </>
          )}
          {!catalog && !error && <p className="opacity-60">Gathering the skill scrolls…</p>}
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="timeZone" className="font-semibold">
              Your time zone
            </label>
            <p className="text-sm opacity-70">
              Your days and the new-day quest choice follow your local time. We detected this one;
              change it if it&apos;s wrong.
            </p>
            <select
              id="timeZone"
              value={timeZone}
              onChange={(e) => setTimeZone(e.target.value)}
              className="rounded-lg border border-current/30 bg-background px-3 py-2"
            >
              {timeZoneOptions(timeZone).map((z) => (
                <option key={z} value={z}>
                  {z.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-semibold">Your usual sleep</p>
            <p className="text-sm opacity-70">
              Your game day changes halfway through your sleep, so a late night still counts toward
              the day you were living. You can change this later.
            </p>
            <div className="flex gap-4">
              <TimeField id="bedtime" label="Bedtime" value={bedtime} onChange={setBedtime} />
              <TimeField id="wakeTime" label="Wake time" value={wakeTime} onChange={setWakeTime} />
            </div>
            <SleepLength bedtime={bedtime} wakeTime={wakeTime} />
          </div>
        </section>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-sm">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        {step > 0 && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep(step - 1);
            }}
            className="rounded-lg border border-current/40 px-5 py-3 font-semibold"
          >
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={next}
            className="flex-1 rounded-lg bg-foreground px-5 py-3 font-semibold text-background"
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="flex-1 rounded-lg bg-foreground px-5 py-3 font-semibold text-background disabled:opacity-60"
          >
            {saving ? "Forging your character…" : "Begin the adventure"}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Repeats the entered schedule back in words, so a slip like 12:00 PM for midnight is
 * easy to spot. Display only: the server works out when the game day changes.
 */
function SleepLength({ bedtime, wakeTime }: { bedtime: string; wakeTime: string }) {
  const toMinutes = (v: string) => {
    const [h, m] = v.split(":").map(Number);
    return h * 60 + m;
  };
  if (!/^\d\d:\d\d$/.test(bedtime) || !/^\d\d:\d\d$/.test(wakeTime) || bedtime === wakeTime) return null;
  const minutes = (toMinutes(wakeTime) - toMinutes(bedtime) + 24 * 60) % (24 * 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const length = rest === 0 ? `${hours} hours` : `${hours} hours ${rest} minutes`;
  return (
    <p className="text-sm opacity-80">
      Asleep from {formatTimeOfDay(bedtime)} to {formatTimeOfDay(wakeTime)}: about {length} of rest.
    </p>
  );
}

function TimeField(props: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-1 flex-col gap-1">
      <label htmlFor={props.id} className="text-sm">
        {props.label}
      </label>
      <input
        id={props.id}
        type="time"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="rounded-lg border border-current/30 bg-transparent px-3 py-2"
      />
    </div>
  );
}
