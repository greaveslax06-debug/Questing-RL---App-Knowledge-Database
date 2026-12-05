"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import { formatAmount, formatGameDate, unitName } from "@/lib/format";
import { MASTERY_LOSS_CONFIRM_PARAM } from "@/lib/logs";
import { searchActivities } from "@/lib/search";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  GameEvent,
  MasteryLossDetails,
  LogActionResponse,
  LogView,
  TodayLogs,
} from "@/lib/types";
import { MomentOverlay } from "./Moments";

// The log screen: quick picks first, then search ("Help me find it") and the category
// lists. The server decides the date, XP and limits; this screen shows what comes back.

const alertClass = "rounded-lg border border-accent/50 bg-accent/10 px-4 py-3 text-sm";
const INTENSITY_ORDER = { LIGHT: 0, MODERATE: 1, HEAVY: 2 } as const;
const INTENSITY_LABEL = { LIGHT: "Light", MODERATE: "Moderate", HEAVY: "Heavy" } as const;

type Feedback = { lines: string[]; tone: "good" | "info" };

export function LogScreen() {
  const [catalog, setCatalog] = useState<ActivitiesResponse | null>(null);
  const [today, setToday] = useState<TodayLogs | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ActivityOption | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [moments, setMoments] = useState<{ events: GameEvent[]; nextUnlock: LogActionResponse["character"]["nextUnlock"] } | null>(null);
  const closeMoments = useCallback(() => setMoments(null), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, t] = await Promise.all([fetch("/api/activities"), fetch("/api/logs/today", { cache: "no-store" })]);
        if (!a.ok || !t.ok) throw new Error();
        const [activities, todayLogs] = [(await a.json()) as ActivitiesResponse, (await t.json()) as TodayLogs];
        if (!cancelled) {
          setCatalog(activities);
          setToday(todayLogs);
        }
      } catch {
        if (!cancelled) setError("Your quest journal didn't open. Refresh the page to try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function applyResult(result: LogActionResponse, extra: string[] = []) {
    setToday(result.today);
    setMoments({ events: result.events, nextUnlock: result.character.nextUnlock });
    // Several new offers (a completed quest plus a newly opened slot) read as one line.
    const lines = [...new Set([...eventLines(result.events), ...extra])];
    setFeedback(lines.length > 0 ? { lines, tone: result.events.length > 0 ? "good" : "info" } : null);
  }

  if (error) return <p role="alert" className={alertClass}>{error}</p>;
  if (!catalog || !today) return <p className="py-12 text-center opacity-60">Opening your quest journal…</p>;

  return (
    <div className="flex flex-col gap-6">
      {moments && <MomentOverlay events={moments.events} nextUnlock={moments.nextUnlock} onDone={closeMoments} />}
      <header className="flex flex-col gap-1">
        <Link href="/" className="text-sm underline opacity-70 hover:opacity-100">
          ← Character sheet
        </Link>
        <p className="text-xs uppercase tracking-widest opacity-60">{formatGameDate(today.gameDate)}</p>
        <h1 className="text-2xl font-bold">Log an activity</h1>
      </header>

      {feedback && (
        <div
          role="status"
          className={`flex flex-col gap-1 rounded-lg border px-4 py-3 text-sm ${
            feedback.tone === "good" ? "border-accent/50 bg-accent/10" : "border-current/20 bg-surface"
          }`}
        >
          {feedback.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      {chosen ? (
        <LogForm
          activity={chosen}
          catalog={catalog.activities}
          today={today}
          onChange={setChosen}
          onCancel={() => setChosen(null)}
          onLogged={(result) => {
            setChosen(null);
            applyResult(result, result.log ? logNotes(result.log) : []);
          }}
        />
      ) : (
        <ActivityPicker catalog={catalog} onPick={(a) => {
          setFeedback(null);
          setChosen(a);
        }} />
      )}

      <TodayList today={today} onChanged={(result, lines) => applyResult(result, lines)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Feedback text
// ---------------------------------------------------------------------------

function eventLines(events: GameEvent[]): string[] {
  return events.flatMap((e) => {
    switch (e.type) {
      case "XP_GAINED":
        return [`+${e.amount} XP`];
      case "LEVEL_UP":
        return [`Level up! You reached Level ${e.to}.`];
      case "NEW_SKILL":
        return [`New skill! ${e.skillName} reached Mastery 1.`];
      case "SKILL_LEVEL_UP":
        return [`Mastery up! ${e.skillName} reached Mastery ${e.to}.`];
      case "QUEST_COMPLETED":
        return [`Quest complete: ${e.activityName}! +${e.xpReward} XP`];
      case "ACHIEVEMENT_UNLOCKED":
        return [`Achievement unlocked: ${e.title}! +${e.xpReward} XP`];
      case "NEW_OFFER":
        return ["New quest cards await in your quest log."];
      default:
        return [];
    }
  });
}

/** Gentle notes on why a log gave less than usual. */
function logNotes(log: LogView): string[] {
  if (!log.rewarded) {
    return ["Logged. You've already earned XP from this activity twice today, so this one goes toward quests only."];
  }
  const notes: string[] = [];
  if (log.characterXp === 0) notes.push("You've earned today's character XP from activities. Quests can still give more.");
  if (!log.skillSlotted) notes.push(`${log.skillName} isn't in a skill slot, so this log gives no mastery XP.`);
  if (log.skillXp > 0) notes.push(`+${log.skillXp} ${log.skillName} mastery XP`);
  return notes;
}

// ---------------------------------------------------------------------------
// Picking an activity
// ---------------------------------------------------------------------------

type Group = { group: string; label: string; versions: ActivityOption[] };

function groupActivities(activities: readonly ActivityOption[]): Group[] {
  const byGroup = new Map<string, ActivityOption[]>();
  for (const a of activities) byGroup.set(a.activityGroup, [...(byGroup.get(a.activityGroup) ?? []), a]);
  return [...byGroup.entries()]
    .map(([group, versions]) => {
      const sorted = [...versions].sort((x, y) => INTENSITY_ORDER[x.intensity] - INTENSITY_ORDER[y.intensity]);
      const label = (sorted.find((v) => v.intensity === "MODERATE") ?? sorted[0]).name;
      return { group, label, versions: sorted };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

function ActivityPicker({ catalog, onPick }: { catalog: ActivitiesResponse; onPick: (a: ActivityOption) => void }) {
  const [query, setQuery] = useState("");
  const loggable = useMemo(() => catalog.activities.filter((a) => a.loggable), [catalog.activities]);
  const byCode = useMemo(() => new Map(loggable.map((a) => [a.code, a])), [loggable]);
  const results = useMemo(() => searchActivities(loggable, query), [loggable, query]);
  const groupsByCategory = useMemo(
    () => Object.fromEntries(CATEGORIES.map((c) => [c, groupActivities(loggable.filter((a) => a.category === c))])),
    [loggable],
  );
  const picks = catalog.quickPicks.map((c) => byCode.get(c)).filter((a): a is ActivityOption => a !== undefined);

  return (
    <section className="flex flex-col gap-4">
      {picks.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Quick picks</h2>
          <div className="flex flex-wrap gap-2">
            {picks.map((a) => (
              <button
                key={a.code}
                type="button"
                onClick={() => onPick(a)}
                className="rounded-full border border-current/30 px-3 py-1.5 text-sm hover:border-current/70"
              >
                {a.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="activity-search" className="text-sm font-semibold">
          Help me find it
        </label>
        <input
          id="activity-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try “lifting”, “yoga” or “budget”"
          className="rounded-lg border border-current/30 bg-transparent px-3 py-2"
        />
        {query.trim() !== "" && (
          <ul className="flex flex-col gap-1">
            {results.length === 0 && (
              <li className="text-sm opacity-70">Nothing matches that yet. Try another word, or browse below.</li>
            )}
            {results.map((a) => (
              <li key={a.code}>
                <button
                  type="button"
                  onClick={() => onPick(a)}
                  className="flex w-full items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-left hover:bg-current/5"
                >
                  <span>{a.name}</span>
                  <span className="shrink-0 text-xs opacity-60">
                    {a.skillName} · {INTENSITY_LABEL[a.intensity]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Or browse by category</p>
        {CATEGORIES.map((category) => (
          <details key={category} className="rounded-lg border border-current/20 bg-surface px-3 py-2">
            <summary className="cursor-pointer font-semibold">
              {CATEGORY_LABELS[category]}
              <span className="ml-2 text-sm font-normal opacity-60">{groupsByCategory[category].length} activities</span>
            </summary>
            <ul className="flex flex-col pt-2">
              {groupsByCategory[category].map((g) => (
                <li key={g.group}>
                  <button
                    type="button"
                    onClick={() => onPick(g.versions[0])}
                    className="flex w-full items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-left hover:bg-current/5"
                  >
                    <span>{g.label}</span>
                    <span className="shrink-0 text-xs opacity-60">{g.versions[0].skillName}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Logging one activity
// ---------------------------------------------------------------------------

function LogForm(props: {
  activity: ActivityOption;
  catalog: readonly ActivityOption[];
  today: TodayLogs;
  onChange: (a: ActivityOption) => void;
  onCancel: () => void;
  onLogged: (result: LogActionResponse) => void;
}) {
  const { activity } = props;
  const [amount, setAmount] = useState(String(activity.defaultAmount));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const versions = useMemo(
    () =>
      props.catalog
        .filter((a) => a.activityGroup === activity.activityGroup && a.loggable)
        .sort((x, y) => INTENSITY_ORDER[x.intensity] - INTENSITY_ORDER[y.intensity]),
    [props.catalog, activity.activityGroup],
  );
  const loggedToday = props.today.logs.filter((l) => l.activityGroup === activity.activityGroup).length;

  async function submit() {
    setError(null);
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter an amount above zero.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityCode: activity.code, amount: value }),
      });
      const body = (await res.json().catch(() => null)) as LogActionResponse | ApiError | null;
      if (res.ok && body && "today" in body) {
        props.onLogged(body);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-current/30 p-4">
      <div>
        <h2 className="text-lg font-semibold">{activity.name}</h2>
        <p className="text-sm opacity-70">
          {activity.skillName} · {CATEGORY_LABELS[activity.category]}
        </p>
      </div>

      {versions.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Which version did you do?</legend>
          {versions.map((v) => (
            <label key={v.code} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="version"
                checked={v.code === activity.code}
                onChange={() => {
                  props.onChange(v);
                  setAmount(String(v.defaultAmount));
                }}
              />
              <span>
                {v.name} <span className="opacity-60">({INTENSITY_LABEL[v.intensity]})</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="amount" className="text-sm font-semibold">
          How much? <span className="font-normal opacity-70">({unitName(activity.unit)})</span>
        </label>
        <input
          id="amount"
          type="number"
          inputMode="decimal"
          min={0}
          max={activity.maxAmountPerLog}
          step="any"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="rounded-lg border border-current/30 bg-transparent px-3 py-2"
        />
        <p className="text-xs opacity-60">Up to {formatAmount(activity.maxAmountPerLog, activity.unit)} in one log.</p>
      </div>

      {loggedToday > 0 && (
        <p className="text-sm">
          You&apos;ve logged this activity {loggedToday === 1 ? "once" : `${loggedToday} times`} today. Log another? Total
          today: {loggedToday + 1}.
        </p>
      )}

      {error && <p role="alert" className={alertClass}>{error}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={props.onCancel} className="rounded-md border border-current/40 px-4 py-2">
          Back
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={saving}
          className="flex-1 rounded-md bg-foreground px-4 py-2 font-semibold text-background disabled:opacity-50"
        >
          {saving ? "Recording…" : "Log it"}
        </button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Today's logs, with corrections
// ---------------------------------------------------------------------------

function TodayList(props: { today: TodayLogs; onChanged: (result: LogActionResponse, lines: string[]) => void }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Today&apos;s logs</h2>
      {props.today.logs.length === 0 ? (
        <p className="text-sm opacity-70">Nothing logged yet today. Every step counts.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...props.today.logs].reverse().map((log) => (
            <LogRow key={log.id} log={log} onChanged={props.onChanged} />
          ))}
        </ul>
      )}
    </section>
  );
}

type Pending = { kind: "edit"; amount: number } | { kind: "delete" };

function LogRow({ log, onChanged }: { log: LogView; onChanged: (r: LogActionResponse, lines: string[]) => void }) {
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [amount, setAmount] = useState(String(log.amount));
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<{ details: MasteryLossDetails; pending: Pending } | null>(null);
  const [saving, setSaving] = useState(false);

  async function send(pending: Pending, confirm: boolean) {
    setSaving(true);
    setError(null);
    const url = `/api/logs/${encodeURIComponent(log.id)}${confirm ? `?${MASTERY_LOSS_CONFIRM_PARAM}=true` : ""}`;
    try {
      const res = await fetch(url, {
        method: pending.kind === "edit" ? "PATCH" : "DELETE",
        headers: pending.kind === "edit" ? { "Content-Type": "application/json" } : undefined,
        body: pending.kind === "edit" ? JSON.stringify({ amount: pending.amount }) : undefined,
      });
      const body = (await res.json().catch(() => null)) as LogActionResponse | ApiError | null;
      if (res.ok && body && "today" in body) {
        setWarning(null);
        setMode("view");
        onChanged(body, [pending.kind === "edit" ? `${log.activityName} updated.` : `${log.activityName} removed.`]);
        return;
      }
      if (body && "error" in body && body.error.code === "MASTERY_LOSS_WARNING") {
        setWarning({ details: body.error.details as MasteryLossDetails, pending });
      } else {
        setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
      }
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  const xpText = log.rewarded
    ? [log.characterXp > 0 ? `+${log.characterXp} XP` : null, log.skillXp > 0 ? `+${log.skillXp} ${log.skillName} mastery XP` : null]
        .filter(Boolean)
        .join(" · ") || "No XP (daily limit reached)"
    : "Counts toward quests (no XP: 2 logs already rewarded today)";

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-current/20 bg-surface p-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{log.activityName}</span>
        <span className="shrink-0 text-sm">{formatAmount(log.amount, log.unit)}</span>
      </div>
      <p className="text-xs opacity-70">{xpText}</p>
      {log.history.length > 0 && (
        <p className="text-xs opacity-60">
          Changed from {formatAmount(log.history[0].oldAmount, log.unit)}
          {log.history.length > 1 ? ` (${log.history.length} changes)` : ""}
        </p>
      )}

      {log.correctionBlock === "LOCKED" && (
        <p className="text-xs opacity-70">🔒 Locked: this log helped complete a quest.</p>
      )}

      {warning && (
        <div role="alert" className={alertClass}>
          <p>{lossText(warning.details, warning.pending)}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => setWarning(null)} className="rounded-md border border-current/40 px-3 py-1.5">
              Keep it as it was
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => send(warning.pending, true)}
              className="rounded-md bg-foreground px-3 py-1.5 font-semibold text-background disabled:opacity-50"
            >
              Save anyway
            </button>
          </div>
        </div>
      )}

      {error && <p role="alert" className={alertClass}>{error}</p>}

      {log.correctionBlock === null && !warning && mode === "view" && (
        <div className="flex gap-3 text-sm">
          <button type="button" onClick={() => setMode("edit")} className="underline opacity-80 hover:opacity-100">
            Change amount
          </button>
          <button type="button" onClick={() => setMode("delete")} className="underline opacity-80 hover:opacity-100">
            Delete
          </button>
        </div>
      )}

      {mode === "edit" && !warning && (
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            aria-label="New amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-28 rounded-md border border-current/30 bg-transparent px-2 py-1"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              const value = Number(amount);
              if (!Number.isFinite(value) || value <= 0) {
                setError("Enter an amount above zero.");
                return;
              }
              send({ kind: "edit", amount: value }, false);
            }}
            className="rounded-md bg-foreground px-3 py-1 text-sm font-semibold text-background disabled:opacity-50"
          >
            Save
          </button>
          <button type="button" onClick={() => setMode("view")} className="text-sm underline opacity-80">
            Cancel
          </button>
        </div>
      )}

      {mode === "delete" && !warning && (
        <div className="flex items-center gap-2 text-sm">
          <span>Delete this log?</span>
          <button
            type="button"
            disabled={saving}
            onClick={() => send({ kind: "delete" }, false)}
            className="rounded-md bg-foreground px-3 py-1 font-semibold text-background disabled:opacity-50"
          >
            Delete
          </button>
          <button type="button" onClick={() => setMode("view")} className="underline opacity-80">
            Keep it
          </button>
        </div>
      )}
    </li>
  );
}

function lossText(details: MasteryLossDetails, pending: Pending): string {
  // Only skill mastery can drop; the character level never does.
  const parts = details.skills.map((s) =>
    s.to === 0
      ? `${s.skillName} back to not started`
      : `${s.skillName} from Mastery ${s.from} to Mastery ${s.to}`,
  );
  const action = pending.kind === "delete" ? "Deleting this log" : "This change";
  return `${action} would take ${parts.join(" and ")}. You can earn it back. Save anyway?`;
}
