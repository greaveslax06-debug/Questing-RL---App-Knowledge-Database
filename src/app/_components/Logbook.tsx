"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import {
  TAKE_CARE_LINE,
  activityBaseName,
  amountDone,
  formatAmount,
  formatGameDate,
  reducedXpLine,
  unitName,
} from "@/lib/format";
import { MASTERY_LOSS_CONFIRM_PARAM } from "@/lib/logs";
import { searchActivities, type ActivityMatch } from "@/lib/search";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  GameEvent,
  LateNightAnswer,
  LateNightDetails,
  MasteryLossDetails,
  LogActionResponse,
  LogView,
  TodayLogs,
} from "@/lib/types";
import { DayRecap } from "./DayRecap";
import { MomentOverlay } from "./Moments";
import { Button, Card, Chip, ErrorNotice, Input, Notice, Panel, RowButton, SafetyNote } from "./ui";

// The logbook: quick picks first, then search ("Help me find it") and the category lists,
// with the open days' logs below. Shared by the log screen and End the day's logout log.
// The server decides the date, XP and limits; this shows what comes back.

const INTENSITY_ORDER = { LIGHT: 0, MODERATE: 1, HEAVY: 2 } as const;
export const INTENSITY_LABEL = { LIGHT: "Light", MODERATE: "Moderate", HEAVY: "Heavy" } as const;

type Feedback = { lines: string[]; tone: "good" | "info" };

export async function fetchTodayLogs(): Promise<TodayLogs> {
  const res = await fetch("/api/logs/today", { cache: "no-store" });
  if (!res.ok) throw new Error();
  return (await res.json()) as TodayLogs;
}

/** Loads the catalog and the open days' logs. Both are null until they're in. */
export function useLogbook() {
  const [catalog, setCatalog] = useState<ActivitiesResponse | null>(null);
  const [today, setToday] = useState<TodayLogs | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, todayLogs] = await Promise.all([fetch("/api/activities"), fetchTodayLogs()]);
        if (!a.ok) throw new Error();
        const activities = (await a.json()) as ActivitiesResponse;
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

  return { catalog, today, setToday, error };
}

export function Logbook(props: {
  catalog: ActivitiesResponse;
  today: TodayLogs;
  onToday: (today: TodayLogs) => void;
  /** Opens the form with a quest's activity and the amount it still needs (a Turn in link). */
  turnIn?: { activity: ActivityOption; amount: number } | null;
  /**
   * The late-night question already answered for this visit (End the day asks it once), so
   * each log sends it along and the recap is that day's. The server still checks it.
   */
  answer?: LateNightAnswer | null;
  /**
   * The game date being ended (End the day). The logbook opens with that day's recap, its
   * logs included, instead of listing the logs at the bottom. The recap steps aside while
   * an activity is being logged.
   */
  recapOf?: string;
  /** Shown above the activity picker, and out of the way while an activity is being logged. */
  children?: ReactNode;
}) {
  const { catalog, today, answer = null } = props;
  const [chosen, setChosen] = useState<ActivityOption | null>(props.turnIn?.activity ?? null);
  /** The amount a Turn in link filled in, until the player picks something else. */
  const [turnInAmount, setTurnInAmount] = useState<number | null>(props.turnIn?.amount ?? null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [moments, setMoments] = useState<{ events: GameEvent[]; nextUnlock: LogActionResponse["character"]["nextUnlock"] } | null>(null);
  const closeMoments = useCallback(() => setMoments(null), []);

  function applyResult(result: LogActionResponse, extra: string[] = []) {
    props.onToday(result.today);
    setMoments({ events: result.events, nextUnlock: result.character.nextUnlock });
    // Several new offers (a completed quest plus a newly opened slot) read as one line.
    const lines = [...new Set([...eventLines(result.events), ...extra])];
    setFeedback(lines.length > 0 ? { lines, tone: result.events.length > 0 ? "good" : "info" } : null);
  }

  // A yes counts only while the day that just ended is still open.
  const forLateNight = answer === "YES" && today.lateNight !== null;
  const recapDay = today.lateNight && today.lateNight.gameDate === props.recapOf ? today.lateNight : today;

  return (
    <>
      {moments && <MomentOverlay events={moments.events} nextUnlock={moments.nextUnlock} onDone={closeMoments} />}
      {feedback && (
        <Notice role="status" tone={feedback.tone === "good" ? "accent" : "plain"} className="flex flex-col gap-1">
          {feedback.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Notice>
      )}

      {chosen ? (
        <LogForm
          activity={chosen}
          turnInAmount={turnInAmount}
          catalog={catalog.activities}
          dayLogs={forLateNight && today.lateNight ? today.lateNight.logs : today.logs}
          dayWord={forLateNight ? "that day" : "today"}
          answer={answer}
          onChange={setChosen}
          onCancel={() => {
            setChosen(null);
            setTurnInAmount(null);
          }}
          onLogged={(result, given) => {
            setChosen(null);
            setTurnInAmount(null);
            applyResult(result, result.log ? logNotes(result.log, result.today.gameDate, given) : []);
          }}
        />
      ) : (
        <>
          {props.recapOf && (
            <DayRecap day={recapDay} isToday={recapDay === today}>
              <LogList title="Activities" inRecap logs={recapDay.logs} onChanged={applyResult} />
            </DayRecap>
          )}
          {props.children}
          <ActivityPicker catalog={catalog} onPick={(a) => {
            setFeedback(null);
            setTurnInAmount(null);
            setChosen(a);
          }} />
        </>
      )}

      {!props.recapOf && (
        <LogList
          title="Today's logs"
          logs={today.logs}
          empty="Nothing logged yet today. Every step counts."
          onChanged={applyResult}
        />
      )}
      {!props.recapOf && today.lateNight && today.lateNight.logs.length > 0 && (
        <LogList
          title={formatGameDate(today.lateNight.gameDate)}
          note="This day is still open for a little while, so you can change its logs."
          logs={today.lateNight.logs}
          onChanged={applyResult}
        />
      )}
    </>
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
      case "ATTRIBUTE_LEVEL_UP":
        return [`Attribute up! ${e.name} is now ${e.to}.`];
      case "QUEST_COMPLETED":
        return [`Quest complete: ${e.activityName}! +${e.xpPaid} XP`];
      case "ACHIEVEMENT_UNLOCKED":
        return [`Achievement unlocked: ${e.title}!${e.xpReward > 0 ? ` +${e.xpReward} XP` : ""}`];
      case "NEW_OFFER":
        return ["New quest cards await in your quest log."];
      case "STREAK_DAY_MARKED":
        return [`${e.today ? "Today" : formatGameDate(e.gameDate)} counts toward your streak.`];
      default:
        return [];
    }
  });
}

/**
 * Which day a late-night log counts for, gentle notes on why a log gave less than usual, and
 * the take-care line after an activity with a safety note.
 */
function logNotes(log: LogView, today: string, answer: LateNightAnswer | null): string[] {
  return [...rewardNotes(log, today, answer), ...(log.safetyNote ? [TAKE_CARE_LINE] : [])];
}

function rewardNotes(log: LogView, today: string, answer: LateNightAnswer | null): string[] {
  const notes: string[] = [];
  const forToday = log.gameDate === today;
  if (!forToday) notes.push(`Counted for ${formatGameDate(log.gameDate)}.`);
  // The late-night window ended between the question and the answer.
  else if (answer === "YES") notes.push("That day has now closed, so this counts for today.");
  if (!log.rewarded) {
    notes.push(
      `Logged. You've already earned XP from this activity twice ${forToday ? "today" : "that day"}, so this one goes toward quests only.`,
    );
    return notes;
  }
  if (log.capReached) {
    notes.push(
      `You've earned ${forToday ? "today's" : "that day's"} character XP from activities. Quests can still give more.`,
    );
  }
  if (!log.skillSlotted) notes.push(`${log.skillName} isn't in a skill slot, so this log gives no mastery XP.`);
  if (log.skillXp > 0) notes.push(`+${log.skillXp} ${log.skillName} mastery XP`);
  if (log.reducedPool) notes.push(reducedXpLine(log.reducedPool, "log"));
  return notes;
}

// ---------------------------------------------------------------------------
// Picking an activity
// ---------------------------------------------------------------------------

type Group = { group: string; label: string; versions: ActivityOption[] };

/** One row per activity, by name, with its versions from Light to Heavy. */
export function groupActivities(activities: readonly ActivityOption[]): Group[] {
  const byGroup = new Map<string, ActivityOption[]>();
  for (const a of activities) byGroup.set(a.activityGroup, [...(byGroup.get(a.activityGroup) ?? []), a]);
  return [...byGroup.entries()]
    .map(([group, versions]) => {
      const sorted = [...versions].sort((x, y) => INTENSITY_ORDER[x.intensity] - INTENSITY_ORDER[y.intensity]);
      return { group, label: activityBaseName(sorted[0].name), versions: sorted };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function ActivityPicker({ catalog, onPick }: { catalog: ActivitiesResponse; onPick: (a: ActivityOption) => void }) {
  const [query, setQuery] = useState("");
  const loggable = useMemo(() => catalog.activities.filter((a) => a.loggable), [catalog.activities]);
  const byCode = useMemo(() => new Map(loggable.map((a) => [a.code, a])), [loggable]);
  const results = useMemo(() => searchActivities(loggable, query), [loggable, query]);
  const found = results.filter((m) => m.by !== "ALSO_KNOWN_AS");
  const alsoKnownAs = results.filter((m) => m.by === "ALSO_KNOWN_AS");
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
              <Chip key={a.code} size="md" onClick={() => onPick(a)}>
                {a.name}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="activity-search" className="text-sm font-semibold">
          Help me find it
        </label>
        <Input
          id="activity-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Try “lifting”, “yoga” or “budget”"
        />
        {query.trim() !== "" && (
          <ul className="flex flex-col gap-1">
            {results.length === 0 && (
              <li className="text-sm opacity-70">Nothing matches that yet. Try another word, or browse below.</li>
            )}
            {found.map((m) => (
              <SearchResult key={m.activity.code} match={m} onPick={onPick} />
            ))}
            {alsoKnownAs.length > 0 && <li className="pt-2 text-sm font-semibold">Also known as</li>}
            {alsoKnownAs.map((m) => (
              <SearchResult key={m.activity.code} match={m} onPick={onPick} />
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Or browse by category</p>
        {CATEGORIES.map((category) => (
          <Card as="details" flat padding="sm" key={category}>
            <summary className="cursor-pointer font-semibold">
              {CATEGORY_LABELS[category]}
              <span className="ml-2 text-sm font-normal opacity-60">{groupsByCategory[category].length} activities</span>
            </summary>
            <ul className="flex flex-col pt-2">
              {groupsByCategory[category].map((g) => (
                <li key={g.group}>
                  <RowButton onClick={() => onPick(g.versions[0])}>
                    <span>{g.label}</span>
                    <span className="shrink-0 text-xs opacity-60">{g.versions[0].skillName}</span>
                  </RowButton>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </section>
  );
}

/** One search result, with the alias that found it unless the name already says it. */
export function SearchResult({ match, onPick }: { match: ActivityMatch; onPick: (a: ActivityOption) => void }) {
  const { activity: a, alias } = match;
  const showAlias = alias !== null && !a.name.toLowerCase().includes(alias.toLowerCase());
  return (
    <li>
      <RowButton onClick={() => onPick(a)}>
        <span>
          {a.name}
          {showAlias && <span className="opacity-60"> ({alias})</span>}
        </span>
        <span className="shrink-0 text-xs opacity-60">
          {a.skillName} · {INTENSITY_LABEL[a.intensity]}
        </span>
      </RowButton>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Logging one activity
// ---------------------------------------------------------------------------

function LogForm(props: {
  activity: ActivityOption;
  /** Filled in by a quest's Turn in button; the player can still change it. */
  turnInAmount: number | null;
  catalog: readonly ActivityOption[];
  /** The logs already made on the day this one is for, to show the new total. */
  dayLogs: readonly LogView[];
  dayWord: "today" | "that day";
  /** The late-night question's answer when it was asked earlier, or null to ask if needed. */
  answer: LateNightAnswer | null;
  onChange: (a: ActivityOption) => void;
  onCancel: () => void;
  /** `answer` is what the player said to the late-night question, or null if it wasn't asked. */
  onLogged: (result: LogActionResponse, answer: LateNightAnswer | null) => void;
}) {
  const { activity } = props;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The day the server's late-night question names, once it has asked. */
  const [askAbout, setAskAbout] = useState<string | null>(null);

  /** The amount waiting for an answer to the late-night question. */
  const [askedAmount, setAskedAmount] = useState<number | null>(null);

  /** The server works out the version again from the amount, when the amount picks it. */
  async function submit(value: number, answer: LateNightAnswer | null) {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityCode: activity.code, amount: value, ...(answer && { lateNight: answer }) }),
      });
      const body = (await res.json().catch(() => null)) as LogActionResponse | ApiError | null;
      if (res.ok && body && "today" in body) {
        props.onLogged(body, answer);
        return;
      }
      if (body && "error" in body && body.error.code === "LATE_NIGHT_ANSWER_NEEDED") {
        setAskAbout((body.error.details as LateNightDetails).gameDate);
        setAskedAmount(value);
        setSaving(false);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <ActivityForm
      activity={activity}
      turnInAmount={props.turnInAmount}
      catalog={props.catalog}
      timesThatDay={props.dayLogs.filter((l) => l.activityGroup === activity.activityGroup).length}
      dayWord={props.dayWord}
      error={error}
      saving={saving}
      submitLabel={saving ? "Recording…" : "Log it"}
      onChange={props.onChange}
      onCancel={props.onCancel}
      onSubmit={(value) => submit(value, props.answer)}
      question={
        askAbout !== null &&
        askedAmount !== null && (
          <LateNightQuestion
            question={`Did this happen on ${formatGameDate(askAbout)}?`}
            disabled={saving}
            onAnswer={(answer) => submit(askedAmount, answer)}
            onCancel={() => setAskAbout(null)}
          />
        )
      }
    />
  );
}

/**
 * One activity's amount, and its version: shown as the amount changes when the amount picks
 * it (the server says where each one starts), or asked for when it doesn't. Shared by logging,
 * which saves at once, and Missed Day Entry, which adds it to a list to save together.
 */
export function ActivityForm(props: {
  activity: ActivityOption;
  catalog: readonly ActivityOption[];
  /** Filled in by a quest's Turn in button; the player can still change it. */
  turnInAmount?: number | null;
  /** How many times the activity is already on the day this is for. */
  timesThatDay: number;
  dayWord: "today" | "that day";
  error: string | null;
  saving?: boolean;
  submitLabel: string;
  onChange: (a: ActivityOption) => void;
  onCancel: () => void;
  /** An amount above zero and within one log's limit, and the version it was. */
  onSubmit: (amount: number, version: ActivityOption) => void;
  /** Takes the buttons' place, and holds the form as it is, while it's shown. */
  question?: ReactNode;
}) {
  const { activity, turnInAmount = null, timesThatDay } = props;
  const [amount, setAmount] = useState(String(turnInAmount ?? activity.defaultAmount));
  const [filledFromQuest, setFilledFromQuest] = useState(turnInAmount !== null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const held = Boolean(props.question);

  const versions = useMemo(
    () =>
      props.catalog
        .filter((a) => a.activityGroup === activity.activityGroup && a.loggable)
        .sort((x, y) => INTENSITY_ORDER[x.intensity] - INTENSITY_ORDER[y.intensity]),
    [props.catalog, activity.activityGroup],
  );
  const amountPicks = activity.startsAt !== null;
  const typed = Number(amount);
  const picked = amountPicks && typed > 0 ? versions.filter((v) => v.startsAt !== null && v.startsAt <= typed).at(-1) : undefined;
  /** The version this log will be, as far as the form knows. */
  const version = picked ?? activity;
  const done = picked && amountDone(picked.name, typed, picked.unit);

  function submit() {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setInvalid("Enter an amount above zero.");
    if (value > activity.maxAmountPerLog) {
      return setInvalid(
        `That's more than one log can hold (up to ${formatAmount(activity.maxAmountPerLog, activity.unit)}). Split a long session into more than one log.`,
      );
    }
    setInvalid(null);
    props.onSubmit(value, version);
  }

  return (
    <Panel as="section" padding="lg" className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">{amountPicks ? activityBaseName(activity.name) : activity.name}</h2>
        <p className="text-sm opacity-70">
          {activity.skillName} · {CATEGORY_LABELS[activity.category]}
        </p>
      </div>

      <SafetyNote note={version.safetyNote} />

      {!amountPicks && versions.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Which version did you do?</legend>
          {versions.map((v) => (
            <label key={v.code} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="version"
                checked={v.code === activity.code}
                disabled={held}
                onChange={() => {
                  props.onChange(v);
                  setAmount(String(v.defaultAmount));
                  setFilledFromQuest(false);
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
        <Input
          id="amount"
          type="number"
          inputMode="decimal"
          min={0}
          max={activity.maxAmountPerLog}
          step="any"
          value={amount}
          disabled={held}
          onChange={(e) => setAmount(e.target.value)}
        />
        {done && (
          <p aria-live="polite" className="text-sm font-semibold">
            {done.amount}: {done.name} <span className="font-normal opacity-60">({INTENSITY_LABEL[version.intensity]})</span>
          </p>
        )}
        {filledFromQuest && (
          <p className="text-sm">Filled in with what your quest still needs. Change it if you did a different amount.</p>
        )}
        <p className="text-xs opacity-60">Up to {formatAmount(activity.maxAmountPerLog, activity.unit)} in one log.</p>
      </div>

      {timesThatDay > 0 && (
        <p className="text-sm">
          You&apos;ve logged this activity {timesThatDay === 1 ? "once" : `${timesThatDay} times`} {props.dayWord}. Log
          another? Total {props.dayWord}: {timesThatDay + 1}.
        </p>
      )}

      <ErrorNotice>{invalid ?? props.error}</ErrorNotice>

      {props.question || (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={props.onCancel}>
            Back
          </Button>
          <Button onClick={submit} disabled={props.saving} className="flex-1">
            {props.submitLabel}
          </Button>
        </div>
      )}
    </Panel>
  );
}

/**
 * After midnight, which day a log (or End the day) is for. The server asks, and works out
 * the date from yes or no.
 */
export function LateNightQuestion(props: {
  question: string;
  disabled: boolean;
  onAnswer: (answer: LateNightAnswer) => void;
  onCancel?: () => void;
}) {
  return (
    <Notice role="alert" className="flex flex-col gap-3">
      <p className="font-semibold">It&apos;s late. {props.question}</p>
      <div className="flex gap-2">
        <Button disabled={props.disabled} onClick={() => props.onAnswer("YES")} className="flex-1">
          Yes
        </Button>
        <Button disabled={props.disabled} onClick={() => props.onAnswer("NO")} className="flex-1">
          No, today
        </Button>
      </div>
      {props.onCancel && (
        <Button variant="link" onClick={props.onCancel} className="self-start text-sm">
          Back
        </Button>
      )}
    </Notice>
  );
}

// ---------------------------------------------------------------------------
// Logs that are still open, with corrections
// ---------------------------------------------------------------------------

function LogList(props: {
  title: string;
  note?: string;
  logs: readonly LogView[];
  empty?: string;
  /** Inside the day recap, where the title is a smaller heading. */
  inRecap?: boolean;
  onChanged: (result: LogActionResponse, lines: string[]) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      {props.inRecap ? (
        <h3 className="text-sm font-semibold">{props.title}</h3>
      ) : (
        <h2 className="text-lg font-semibold">{props.title}</h2>
      )}
      {props.note && <p className="text-sm opacity-70">{props.note}</p>}
      {props.logs.length === 0 ? (
        <p className="text-sm opacity-70">{props.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...props.logs].reverse().map((log) => (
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
        // A new amount can be a new version, so an update names the log as it is now.
        onChanged(body, [pending.kind === "edit" ? `Updated: ${logLine(body.log ?? log)}.` : `Removed: ${logLine(log)}.`]);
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

  const done = amountDone(log.activityName, log.amount, log.unit);
  const xpText = log.rewarded
    ? [log.characterXp > 0 ? `+${log.characterXp} XP` : null, log.skillXp > 0 ? `+${log.skillXp} ${log.skillName} mastery XP` : null]
        .filter(Boolean)
        .join(" · ") || (log.reducedPool ? "No XP (past a full day's work)" : "No XP (daily limit reached)")
    : "Counts toward quests (no XP: 2 logs already rewarded that day)";

  return (
    <Card as="li" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{done.name}</span>
        <span className="shrink-0 text-sm">{done.amount}</span>
      </div>
      <p className="text-xs opacity-70">{xpText}</p>
      {log.history.length > 0 && (
        <p className="text-xs opacity-60">
          Changed from {amountDone(log.activityName, log.history[0].oldAmount, log.unit).amount}
          {log.history.length > 1 ? ` (${log.history.length} changes)` : ""}
        </p>
      )}

      {log.correctionBlock === "LOCKED" && (
        <p className="text-xs opacity-70">🔒 Locked: this log helped complete a quest.</p>
      )}

      {warning && (
        <Notice role="alert">
          <p>{lossText(warning.details, warning.pending)}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setWarning(null)}>
              Keep it as it was
            </Button>
            <Button size="sm" disabled={saving} onClick={() => send(warning.pending, true)}>
              Save anyway
            </Button>
          </div>
        </Notice>
      )}

      <ErrorNotice>{error}</ErrorNotice>

      {log.correctionBlock === null && !warning && mode === "view" && (
        <div className="flex gap-3 text-sm">
          <Button variant="link" onClick={() => setMode("edit")}>
            Change amount
          </Button>
          <Button variant="link" onClick={() => setMode("delete")}>
            Delete
          </Button>
        </div>
      )}

      {mode === "edit" && !warning && (
        <div className="flex gap-2">
          <Input
            size="sm"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            aria-label="New amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-28"
          />
          <Button
            size="xs"
            disabled={saving}
            onClick={() => {
              const value = Number(amount);
              if (!Number.isFinite(value) || value <= 0) {
                setError("Enter an amount above zero.");
                return;
              }
              send({ kind: "edit", amount: value }, false);
            }}
          >
            Save
          </Button>
          <Button variant="link" onClick={() => setMode("view")} className="text-sm">
            Cancel
          </Button>
        </div>
      )}

      {mode === "delete" && !warning && (
        <div className="flex items-center gap-2 text-sm">
          <span>Delete this log?</span>
          <Button size="xs" disabled={saving} onClick={() => send({ kind: "delete" }, false)}>
            Delete
          </Button>
          <Button variant="link" onClick={() => setMode("view")}>
            Keep it
          </Button>
        </div>
      )}
    </Card>
  );
}

/** "Gym - Light session, 30 minutes". */
function logLine(log: LogView): string {
  const { name, amount } = amountDone(log.activityName, log.amount, log.unit);
  return `${name}, ${amount}`;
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
