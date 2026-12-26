"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import {
  TAKE_CARE_LINE,
  activityBaseName,
  amountDone,
  formatAmount,
  formatClock,
  formatGameDate,
  reducedXpLine,
  unitName,
} from "@/lib/format";
import { EDIT_CONFIRM_PARAM } from "@/lib/logs";
import { searchActivities, type ActivityMatch } from "@/lib/search";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  EditWarningDetails,
  GameEvent,
  LateNightAnswer,
  LateNightDetails,
  LogActionResponse,
  LogView,
  OpenDay,
  TodayLogs,
} from "@/lib/types";
import { clockTime } from "@/lib/doneAt";
import { DayRecap } from "./DayRecap";
import { DoneAtField, doneAtOf, timeProblem, type PickedTime } from "./DoneAtField";
import { MomentOverlay } from "./Moments";
import { Button, Card, Chip, ErrorNotice, Eyebrow, Input, Notice, Panel, RowButton, SafetyNote } from "./ui";
import { ChevronIcon } from "./ui/icons";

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
  /** The log opened for editing, which takes the picker's place. */
  const [editing, setEditing] = useState<LogView | null>(null);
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
    const good = result.events.some((e) => e.type !== "QUEST_UNDONE");
    setFeedback(lines.length > 0 ? { lines, tone: good ? "good" : "info" } : null);
  }

  function edit(log: LogView) {
    setChosen(null);
    setTurnInAmount(null);
    setFeedback(null);
    setEditing(log);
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

      {editing ? (
        <EditLog
          key={editing.id}
          log={editing}
          day={editing.gameDate === today.lateNight?.gameDate ? today.lateNight : today}
          isToday={editing.gameDate === today.gameDate}
          catalog={catalog}
          onCancel={() => setEditing(null)}
          onSaved={(result, line) => {
            setEditing(null);
            applyResult(result, [line]);
          }}
        />
      ) : chosen ? (
        <LogForm
          activity={chosen}
          turnInAmount={turnInAmount}
          catalog={catalog.activities}
          today={today}
          forLateNight={forLateNight}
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
              <LogList title="Activities" inRecap logs={recapDay.logs} onEdit={edit} />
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
          onEdit={edit}
        />
      )}
      {!props.recapOf && today.lateNight && today.lateNight.logs.length > 0 && (
        <LogList
          title={formatGameDate(today.lateNight.gameDate)}
          note="This day is still open for a little while, so you can change its logs."
          logs={today.lateNight.logs}
          onEdit={edit}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Feedback text
// ---------------------------------------------------------------------------

/** What a buff the log started does. One from earlier in the day may already have run out. */
function buffLine(e: Extract<GameEvent, { type: "BUFF_STARTED" }>): string {
  const lasts = e.endsAt === null ? "for the rest of the day" : `until ${formatClock(e.endsAt)}`;
  if (e.since === null) return `${e.name} ${e.again ? "starts over" : "begins"}: ${e.does} ${lasts}. It starts with your next deed.`;
  if (e.endsAt !== null && new Date(e.endsAt) <= new Date()) {
    return `${e.name} ran from ${formatClock(e.since)} to ${formatClock(e.endsAt)}: ${e.does} for what you did in that time.`;
  }
  return `${e.name} ${e.again ? "started over" : "began"} at ${formatClock(e.since)}: ${e.does} ${lasts}.`;
}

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
        return [`${e.kind === "ELITE" ? "Elite quest" : "Quest"} complete: ${e.activityName}! +${e.xpPaid} XP`];
      case "QUEST_UNDONE":
        return [
          e.outcome === "RETURNS"
            ? `Your ${activityBaseName(e.activityName)} quest is back in your quest log, with the progress it still has.`
            : `Your ${activityBaseName(e.activityName)} quest is closed.`,
        ];
      case "ACHIEVEMENT_UNLOCKED":
        return [`Achievement unlocked: ${e.title}!${e.xpReward > 0 ? ` +${e.xpReward} XP` : ""}`];
      case "BUFF_STARTED":
        return [buffLine(e)];
      case "QUEST_XP_CHANGED":
        return [`Your ${activityBaseName(e.activityName)} quest now pays ${e.to} XP instead of ${e.from}.`];
      case "NEW_OFFER":
        return [`New ${e.kind === "ELITE" ? "Elite " : ""}quest cards await in your quest log.`];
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
  today: TodayLogs;
  /** This visit is for the day that just ended (End the day, after a yes). */
  forLateNight: boolean;
  /** The late-night question's answer when it was asked earlier, or null to ask if needed. */
  answer: LateNightAnswer | null;
  onChange: (a: ActivityOption) => void;
  onCancel: () => void;
  /** `answer` is what the player said to the late-night question, or null if it wasn't asked. */
  onLogged: (result: LogActionResponse, answer: LateNightAnswer | null) => void;
}) {
  const { activity, today } = props;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<PickedTime>(null);
  const isLateDay = props.forLateNight && today.lateNight !== null;
  const days = isLateDay ? { day: today.lateNight!, lateNight: null } : { day: today, lateNight: today.lateNight };
  const doneAt = doneAtOf(picked, days);
  // A time before midnight counts for the day that just ended.
  const dayLogs = !isLateDay && today.lateNight && doneAt && doneAt < new Date(today.times.startsAt) ? today.lateNight.logs : days.day.logs;
  /** The day the server's late-night question names, once it has asked. */
  const [askAbout, setAskAbout] = useState<string | null>(null);

  /** The amount waiting for an answer to the late-night question. */
  const [askedAmount, setAskedAmount] = useState<number | null>(null);

  /** The server works out the version again from the amount, when the amount picks it. */
  async function submit(value: number, answer: LateNightAnswer | null) {
    const problem = timeProblem(picked, days);
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      const res = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityCode: activity.code,
          amount: value,
          ...(doneAt && { doneAt: doneAt.toISOString() }),
          ...(answer && { lateNight: answer }),
        }),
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
      timesThatDay={dayLogs.filter((l) => l.activityGroup === activity.activityGroup).length}
      dayWord={dayLogs === today.logs ? "today" : "that day"}
      error={error}
      saving={saving}
      submitLabel={saving ? "Recording…" : "Log it"}
      onChange={props.onChange}
      onCancel={props.onCancel}
      onSubmit={(value) => submit(value, props.answer)}
      when={
        <DoneAtField
          {...days}
          unchanged="Now"
          picked={picked}
          isToday={!isLateDay}
          disabled={saving || askAbout !== null}
          questPickedAt={
            props.turnInAmount === null
              ? null
              : today.questPicks.find((q) => q.activityGroup === activity.activityGroup)?.pickedAt
          }
          onPick={(next) => {
            setPicked(next);
            setError(null);
          }}
        />
      }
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
  /** Editing a log: the amount it has, which stays when another version is chosen. */
  loggedAmount?: number;
  /** A small heading over the activity's name. */
  eyebrow?: string;
  /** When it was done, shown under the amount. Missed Day Entry doesn't ask. */
  when?: ReactNode;
  /** Extra choices, shown above the buttons. */
  extra?: ReactNode;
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
  const [amount, setAmount] = useState(String(props.loggedAmount ?? turnInAmount ?? activity.defaultAmount));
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
        {props.eyebrow && <Eyebrow>{props.eyebrow}</Eyebrow>}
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
                  if (props.loggedAmount === undefined) setAmount(String(v.defaultAmount));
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

      {props.when}

      {timesThatDay > 0 && (
        <p className="text-sm">
          You&apos;ve logged this activity {timesThatDay === 1 ? "once" : `${timesThatDay} times`} {props.dayWord}. Log
          another? Total {props.dayWord}: {timesThatDay + 1}.
        </p>
      )}

      <ErrorNotice>{invalid ?? props.error}</ErrorNotice>

      {!held && props.extra}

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
  onEdit: (log: LogView) => void;
}) {
  return (
    <section className="flex flex-col gap-2">
      {props.inRecap ? (
        <h3 className="text-sm font-semibold">{props.title}</h3>
      ) : (
        <h2 className="text-lg font-semibold">{props.title}</h2>
      )}
      {props.note && <p className="text-sm opacity-70">{props.note}</p>}
      {props.logs.some((l) => l.canEdit) && <p className="text-sm opacity-70">Tap a log to change or delete it.</p>}
      {props.logs.length === 0 ? (
        <p className="text-sm opacity-70">{props.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...props.logs].reverse().map((log) => (
            <LogRow key={log.id} log={log} onEdit={props.onEdit} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** One log. While its day is open, a tap opens it for editing. */
function LogRow({ log, onEdit }: { log: LogView; onEdit: (log: LogView) => void }) {
  const done = amountDone(log.activityName, log.amount, log.unit);
  const xpText = log.rewarded
    ? [log.characterXp > 0 ? `+${log.characterXp} XP` : null, log.skillXp > 0 ? `+${log.skillXp} ${log.skillName} mastery XP` : null]
        .filter(Boolean)
        .join(" · ") || (log.reducedPool ? "No XP (past a full day's work)" : "No XP (daily limit reached)")
    : "Counts toward quests (no XP: 2 logs already rewarded that day)";
  const content = (
    <span className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{done.name}</span>
        <span className="shrink-0 text-sm">{done.amount}</span>
      </span>
      <span className="text-xs opacity-70">
        {formatClock(log.doneAt)} · {xpText}
      </span>
    </span>
  );
  return (
    <Card as="li">
      {log.canEdit ? (
        <button
          type="button"
          aria-label={`Edit ${logLine(log)}`}
          onClick={() => onEdit(log)}
          className="flex w-full items-center gap-2 text-left"
        >
          {content}
          <ChevronIcon className="size-5 shrink-0 -rotate-90 opacity-60" />
        </button>
      ) : (
        content
      )}
    </Card>
  );
}

type Edit = { kind: "change"; activityCode: string; amount: number; doneAt?: string } | { kind: "delete" };

/**
 * Editing one log: its activity, version, amount and time, or deleting it. The server works out what
 * the edit changes, and asks first when it would take back something already earned.
 */
function EditLog(props: {
  log: LogView;
  /** The open day the log counts for, which it keeps. */
  day: OpenDay;
  isToday: boolean;
  catalog: ActivitiesResponse;
  onCancel: () => void;
  onSaved: (result: LogActionResponse, line: string) => void;
}) {
  const { log, catalog } = props;
  const logged = catalog.activities.find((a) => a.code === log.activityCode) ?? null;
  const [activity, setActivity] = useState(logged);
  const [choosing, setChoosing] = useState(logged === null);
  const [picked, setPicked] = useState<PickedTime>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<{ details: EditWarningDetails; edit: Edit } | null>(null);
  const [saving, setSaving] = useState(false);

  // The form opens at the top of the screen, and the log tapped may be far below it.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [choosing]);

  async function send(edit: Edit, confirm: boolean) {
    setSaving(true);
    setError(null);
    const url = `/api/logs/${encodeURIComponent(log.id)}${confirm ? `?${EDIT_CONFIRM_PARAM}=true` : ""}`;
    const { kind, ...change } = edit;
    try {
      const res = await fetch(url, {
        method: kind === "change" ? "PATCH" : "DELETE",
        headers: kind === "change" ? { "Content-Type": "application/json" } : undefined,
        body: kind === "change" ? JSON.stringify(change) : undefined,
      });
      const body = (await res.json().catch(() => null)) as LogActionResponse | ApiError | null;
      if (res.ok && body && "today" in body) {
        props.onSaved(body, kind === "change" ? `Updated: ${logLine(body.log ?? log)}.` : `Removed: ${logLine(log)}.`);
        return;
      }
      if (body && "error" in body && body.error.code === "EDIT_WARNING") {
        setWarning({ details: body.error.details as EditWarningDetails, edit });
      } else {
        setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
      }
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setDeleting(false);
    setSaving(false);
  }

  if (choosing || activity === null) {
    return (
      <div ref={top} className="flex flex-col gap-4">
        <div>
          <Eyebrow>Edit log</Eyebrow>
          <h2 className="text-lg font-semibold">What was it really?</h2>
          <p className="text-sm opacity-70">Logged as {logLine(log)}.</p>
        </div>
        <Button variant="secondary" onClick={() => (activity ? setChoosing(false) : props.onCancel())} className="self-start">
          Back
        </Button>
        <ActivityPicker
          catalog={catalog}
          onPick={(a) => {
            // Its own activity again: keep the version it was logged as.
            setActivity(logged && a.activityGroup === logged.activityGroup ? logged : a);
            setChoosing(false);
          }}
        />
      </div>
    );
  }

  const days = { day: props.day, lateNight: null };
  const sameActivity = activity.activityGroup === log.activityGroup;
  return (
    <div ref={top}>
      <ActivityForm
        key={activity.activityGroup}
        eyebrow="Edit log"
        activity={activity}
        catalog={catalog.activities}
        loggedAmount={sameActivity ? log.amount : undefined}
        timesThatDay={0}
        dayWord="today"
        error={error}
        saving={saving}
        submitLabel={saving ? "Saving…" : "Save changes"}
        onChange={setActivity}
        onCancel={props.onCancel}
        onSubmit={(amount, version) => {
          const problem = timeProblem(picked, days);
          if (problem) return setError(problem);
          const time = doneAtOf(picked, days);
          // The field has no seconds, so the log's own minute is no change.
          const doneAt = time && clockTime(time) === clockTime(new Date(log.doneAt)) ? null : time;
          if (version.code === log.activityCode && amount === log.amount && doneAt === null) return props.onCancel();
          send({ kind: "change", activityCode: version.code, amount, ...(doneAt && { doneAt: doneAt.toISOString() }) }, false);
        }}
        when={
          <DoneAtField
            {...days}
            unchanged={formatClock(log.doneAt)}
            loggedAs={log.doneAt}
            picked={picked}
            isToday={props.isToday}
            disabled={saving || deleting || warning !== null}
            onPick={(next) => {
              setPicked(next);
              setError(null);
            }}
          />
        }
        extra={
          <div className="flex gap-4 text-sm">
            <Button variant="link" disabled={saving} onClick={() => setChoosing(true)}>
              Change activity
            </Button>
            <Button variant="link" disabled={saving} onClick={() => setDeleting(true)}>
              Delete log
            </Button>
          </div>
        }
        question={
          warning ? (
            <EditQuestion
              text={warningText(warning.details)}
              keepLabel="Keep it as it was"
              confirmLabel={saving ? "Saving…" : "Save anyway"}
              disabled={saving}
              onKeep={() => setWarning(null)}
              onConfirm={() => send(warning.edit, true)}
            />
          ) : deleting ? (
            <EditQuestion
              text="Delete this log?"
              keepLabel="Keep it"
              confirmLabel={saving ? "Deleting…" : "Delete"}
              disabled={saving}
              onKeep={() => setDeleting(false)}
              onConfirm={() => send({ kind: "delete" }, false)}
            />
          ) : null
        }
      />
    </div>
  );
}

function EditQuestion(props: {
  text: string;
  keepLabel: string;
  confirmLabel: string;
  disabled: boolean;
  onKeep: () => void;
  onConfirm: () => void;
}) {
  return (
    <Notice role="alert" className="flex flex-col gap-3">
      <p>{props.text}</p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={props.disabled} onClick={props.onKeep} className="flex-1">
          {props.keepLabel}
        </Button>
        <Button disabled={props.disabled} onClick={props.onConfirm} className="flex-1">
          {props.confirmLabel}
        </Button>
      </div>
    </Notice>
  );
}

/** "Gym - Light session, 30 minutes". */
function logLine(log: LogView): string {
  const { name, amount } = amountDone(log.activityName, log.amount, log.unit);
  return `${name}, ${amount}`;
}

const listOf = (parts: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(parts);

/** Names everything an edit takes back, with its XP. The character level never drops. */
function warningText({ quests, lowered, achievements, skills }: EditWarningDetails): string {
  const questName = (name: string) => `your ${activityBaseName(name)} quest`;
  const parts = [
    ...quests.map((q) => `undo ${questName(q.activityName)} and take back its ${q.xpTakenBack} XP`),
    ...lowered.map((q) => `lower what ${questName(q.activityName)} paid by ${q.xpTakenBack} XP`),
    ...achievements.map(
      (a) => `take back the ${a.title} achievement${a.xpTakenBack > 0 ? ` and its ${a.xpTakenBack} XP` : ""}`,
    ),
    ...skills.map((s) =>
      s.to === 0 ? `take ${s.skillName} back to not started` : `take ${s.skillName} from Mastery ${s.from} to Mastery ${s.to}`,
    ),
  ];
  const closing = quests
    .filter((q) => q.outcome === "SLOT_TAKEN")
    .map((q) => `The ${activityBaseName(q.activityName)} quest will close, because its slot holds a new quest.`);
  // A quest that only pays less stays completed, so there's nothing to earn again.
  const again = parts.length > lowered.length ? "Your level stays, and you can earn it all again." : "Your level stays.";
  return [`This will ${listOf(parts)}.`, ...closing, again, "Save anyway?"].join(" ");
}
