"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  actionName,
  amountPicks,
  byLabel,
  groupActivities,
  openingVersion,
  shownName,
  startingAmount,
  versionAtAmount,
  versionsOf,
} from "@/lib/activities";
import type { ActivityArt } from "@/lib/activityArt";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import {
  TAKE_CARE_LINE,
  activityBaseName,
  formatAmount,
  formatClock,
  formatGameDate,
  logLine,
  questKindName,
  unitName,
} from "@/lib/format";
import { warningText } from "@/lib/editWarning";
import { EDIT_CONFIRM_PARAM } from "@/lib/logs";
import { searchActivities, type ActivityMatch } from "@/lib/search";
import { logSound } from "@/lib/sound";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  EditWarningDetails,
  GameEvent,
  LastLog,
  LateNightAnswer,
  LateNightDetails,
  LogActionResponse,
  LogView,
  OpenDay,
  OtherDay,
  TodayLogs,
} from "@/lib/types";
import { clockTime } from "@/lib/doneAt";
import { DOUBLED_NOTE } from "@/lib/upkeep";
import { DayRecap } from "./DayRecap";
import { DoneAtField, doneAtOf, timeProblem, type PickedTime } from "./DoneAtField";
import { useGameState } from "./GameState";
import { MomentOverlay } from "./Moments";
import { sounds } from "./sounds";
import { LogCard, LogsHeading } from "./LogCard";
import { CreateOwnActivity } from "./OwnActivityForm";
import { useFirstTime } from "./useFirstTime";
import {
  ActivityBadge,
  ActivityIcon,
  Button,
  Card,
  Chip,
  ErrorNotice,
  Eyebrow,
  Input,
  Notice,
  Panel,
  RadioRow,
  RowButton,
  SafetyNote,
  SearchField,
} from "./ui";

// The logbook: search first ("What did you do?"), then quick picks and the category lists,
// with the open days' logs below. Shared by the log screen and End the day's logout log.
// The server decides the date, XP and limits; this shows what comes back.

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

  return { catalog, setCatalog, today, setToday, error };
}

export function Logbook(props: {
  catalog: ActivitiesResponse;
  /** The player created an activity, so the catalog has one more. */
  onCatalog: (catalog: ActivitiesResponse) => void;
  today: TodayLogs;
  onToday: (today: TodayLogs) => void;
  /** Opens the form with a quest's activity and the amount it still needs (a Turn in link). */
  turnIn?: { activity: ActivityOption; amount: number } | null;
  /** The earlier day the form opens with: a link's, or the last one the player picked. */
  forDay?: OtherDay | null;
  /** The player picked an earlier day, or null for today. */
  onForDay?: (day: OtherDay | null) => void;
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
  const { updateSheet } = useGameState();

  /** The log opened for editing, which takes the picker's place. */
  const [editing, setEditing] = useState<LogView | null>(null);
  /** The amount a Turn in link filled in, until the player picks something else. */
  const [turnInAmount, setTurnInAmount] = useState<number | null>(props.turnIn?.amount ?? null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [moments, setMoments] = useState<Pick<LogActionResponse, "events" | "character"> | null>(null);
  const closeMoments = useCallback(() => setMoments(null), []);

  function applyResult(result: LogActionResponse, extra: string[], first: string[] = []) {
    props.onToday(result.today);
    updateSheet(result.character);
    setMoments(result);
    // Several new offers (a completed quest plus a newly opened slot) read as one line.
    const lines = [...new Set([...first, ...eventLines(result.events), ...extra])];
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
      {moments && <MomentOverlay events={moments.events} character={moments.character} onDone={closeMoments} />}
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
          day={[today.lateNight, ...today.late].find((d) => d?.gameDate === editing.gameDate) ?? today}
          isToday={editing.gameDate === today.gameDate}
          catalog={catalog}
          onCatalog={props.onCatalog}
          lastLogs={today.lastLogs}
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
          // The logout log is about the day being ended, so it doesn't offer another.
          otherDays={props.recapOf ? [] : today.otherDays}
          forDay={props.forDay ?? null}
          onDay={props.onForDay}
          onStale={async () => props.onToday(await fetchTodayLogs())}
          onChange={setChosen}
          onCancel={() => {
            setChosen(null);
            setTurnInAmount(null);
          }}
          onLogged={(result, given) => {
            setChosen(null);
            setTurnInAmount(null);
            const sound = logSound(result.log, result.events);
            if (sound) sounds.playEffect(sound);
            applyResult(result, [], result.log ? logNotes(result.log, result.today.gameDate, given) : []);
          }}
        />
      ) : (
        <>
          {props.recapOf && (
            <DayRecap day={recapDay} isToday={recapDay === today}>
              <LogList title="Activities" inRecap day={recapDay} isToday={recapDay === today} onEdit={edit} />
            </DayRecap>
          )}
          {props.children}
          <ActivityPicker
            catalog={catalog}
            onCatalog={props.onCatalog}
            lastLogs={today.lastLogs}
            onPick={(a) => {
              setFeedback(null);
              setTurnInAmount(null);
              setChosen(a);
            }}
          />
        </>
      )}

      {!props.recapOf && (
        <LogList
          title="Today's logs"
          day={today}
          isToday
          empty="Nothing logged yet."
          onEdit={edit}
        />
      )}
      {!props.recapOf && today.lateNight && today.lateNight.logs.length > 0 && (
        <LogList
          title={formatGameDate(today.lateNight.gameDate)}
          note="Still open for changes."
          day={today.lateNight}
          isToday={false}
          onEdit={edit}
        />
      )}
      {!props.recapOf &&
        today.late.map((day) => (
          <LogList key={day.gameDate} title={formatGameDate(day.gameDate)} day={day} isToday={false} onEdit={edit} />
        ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Feedback text
// ---------------------------------------------------------------------------

/** What a buff the log started does. One from earlier in the day may already have run out. */
function buffLine(e: Extract<GameEvent, { type: "BUFF_STARTED" }>): string {
  const lasts = e.endsAt === null ? "for the rest of the day" : `until ${formatClock(e.endsAt)}`;
  if (e.since === null) return `${e.name}: ${e.does} ${lasts}, from your next log`;
  if (e.endsAt === null) return `${e.name}: ${e.does} ${lasts}, from ${formatClock(e.since)}`;
  return `${e.name}: ${e.does}, ${formatClock(e.since)} to ${formatClock(e.endsAt)}`;
}

/** What happened, for the message after logging. The XP shows beside the day's logs. */
function eventLines(events: GameEvent[]): string[] {
  return events.flatMap((e) => {
    switch (e.type) {
      case "LEVEL_UP":
        return [`Level ${e.to}!`];
      case "NEW_SKILL":
        return [`New skill: ${e.skillName}`];
      case "SKILL_LEVEL_UP":
        return [`${e.skillName}: Mastery ${e.to}!`];
      case "ATTRIBUTE_LEVEL_UP":
        return [`${e.name}: ${e.to}!`];
      case "MASTERY_RESTORED":
        return [`${e.skillName} is back to Mastery ${e.to}.`];
      case "ATTRIBUTE_RESTORED":
        return [`${e.name} is back to ${e.to}.`];
      case "QUEST_COMPLETED":
        return [`${questKindName(e)} complete: ${e.activityName}! +${e.xpPaid} XP`];
      case "QUEST_UNDONE":
        return [
          e.outcome === "RETURNS"
            ? `Your ${activityBaseName(e.activityName)} quest is back in your quest log.`
            : `Your ${activityBaseName(e.activityName)} quest is closed.`,
        ];
      case "ACHIEVEMENT_UNLOCKED":
        return [`Achievement unlocked: ${e.title}!${e.xpReward > 0 ? ` +${e.xpReward} XP` : ""}`];
      case "BUFF_STARTED":
        return [buffLine(e)];
      case "QUEST_XP_CHANGED":
        return [`${activityBaseName(e.activityName)} quest: now ${e.to} XP, was ${e.from}`];
      case "NEW_OFFER":
        return [`New ${e.kind === "ELITE" ? "Elite " : ""}quest cards are ready.`];
      case "STREAK_DAY_MARKED":
        return [`${e.today ? "Today" : formatGameDate(e.gameDate)} counts toward your streak.`];
      default:
        return [];
    }
  });
}

/**
 * What was logged, which day a late-night log counts for, its mastery XP, and the take-care line after
 * an activity with a safety note.
 */
function logNotes(log: LogView, today: string, answer: LateNightAnswer | null): string[] {
  const notes = [`Logged: ${logLine(log)}.`];
  if (log.gameDate !== today) notes.push(`Counted for ${formatGameDate(log.gameDate)}.`);
  // The late-night window ended between the question and the answer.
  else if (answer === "YES") notes.push("That day closed, so this counts for today.");
  if (log.skillXp > 0) {
    notes.push(`+${log.skillXp} ${log.skillName} mastery XP${log.skillXpDoubled ? ` (${DOUBLED_NOTE})` : ""}`);
  }
  if (log.safetyNote) notes.push(TAKE_CARE_LINE);
  return notes;
}

// ---------------------------------------------------------------------------
// Picking an activity
// ---------------------------------------------------------------------------

/**
 * Finds an activity to log. Each one shows once. Where its versions are different actions, the
 * form opens on the one the search matched, or else the one logged last. When nothing fits, the
 * player can create their own, and the form opens with it.
 */
export function ActivityPicker(props: {
  catalog: ActivitiesResponse;
  onCatalog: (catalog: ActivitiesResponse) => void;
  lastLogs: readonly LastLog[];
  onPick: (a: ActivityOption) => void;
}) {
  const { catalog } = props;
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const loggable = useMemo(() => catalog.activities.filter((a) => a.loggable), [catalog.activities]);
  const groups = useMemo(() => groupActivities(loggable).sort(byLabel), [loggable]);
  const results = useMemo(() => searchActivities(loggable, query), [loggable, query]);
  const found = results.filter((m) => m.by !== "ALSO_KNOWN_AS");
  const alsoKnownAs = results.filter((m) => m.by === "ALSO_KNOWN_AS");
  const groupsByCategory = useMemo(
    () => Object.fromEntries(CATEGORIES.map((c) => [c, groups.filter((g) => g.versions[0].category === c)])),
    [groups],
  );
  const picks = catalog.quickPicks.flatMap((group) => groups.find((g) => g.group === group) ?? []);
  const pick = (versions: readonly ActivityOption[]) => props.onPick(openingVersion(versions, props.lastLogs));

  if (creating) {
    return (
      <CreateOwnActivity
        catalog={catalog}
        search={query}
        onBack={() => setCreating(false)}
        onFound={pick}
        onCreated={(next, versions) => {
          props.onCatalog(next);
          pick(versions);
        }}
      />
    );
  }
  const createOwn = (
    <Button variant="link" onClick={() => setCreating(true)} className="self-start text-sm">
      Not here? Create your own
    </Button>
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <SearchField
          aria-label="What did you do?"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="What did you do?"
        />
        {query.trim() !== "" && (
          <ul className="flex flex-col gap-1">
            {results.length === 0 && (
              <li className="text-sm text-quiet">No match. Try another word, or browse below.</li>
            )}
            {found.map((m) => (
              <SearchResult key={m.activity.group} match={m} onPick={pick} />
            ))}
            {alsoKnownAs.length > 0 && <li className="pt-2 text-sm font-semibold">Also known as</li>}
            {alsoKnownAs.map((m) => (
              <SearchResult key={m.activity.group} match={m} onPick={pick} />
            ))}
            <li>{createOwn}</li>
          </ul>
        )}
      </div>

      {picks.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Quick picks</h2>
          <div className="flex flex-wrap gap-2">
            {picks.map((g) => (
              <Chip key={g.group} size="md" onClick={() => pick(g.versions)}>
                <ActivityName art={g.versions[0].art}>{g.label}</ActivityName>
              </Chip>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Or browse by category</p>
        {CATEGORIES.map((category) => (
          <Card as="details" flat padding="sm" key={category}>
            <summary className="cursor-pointer font-semibold">
              {CATEGORY_LABELS[category]}
              <span className="ml-2 text-sm font-normal text-quiet">{groupsByCategory[category].length} activities</span>
            </summary>
            <ul className="flex flex-col pt-2">
              {groupsByCategory[category].map((g) => (
                <li key={g.group}>
                  <RowButton onClick={() => pick(g.versions)}>
                    <ActivityName art={g.versions[0].art}>{g.label}</ActivityName>
                    <span className="shrink-0 text-xs text-quiet">{g.skillName}</span>
                  </RowButton>
                </li>
              ))}
            </ul>
          </Card>
        ))}
        {createOwn}
      </div>
    </section>
  );
}

/** An activity's icon and name, for a chip or a row. */
export function ActivityName({ art, children }: { art: ActivityArt; children: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <ActivityIcon art={art} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** One search result, with the alias or the action that found it unless the name already says it. */
export function SearchResult(props: { match: ActivityMatch; onPick: (versions: readonly ActivityOption[]) => void }) {
  const { match, onPick } = props;
  const { activity, versions } = match;
  const [first] = versions;
  const oneAction = versions.length === 1 && activity.versions.length > 1 && !amountPicks(first);
  const foundBy = match.alias ?? (oneAction ? actionName(first) : null);
  const showFoundBy = foundBy !== null && !activity.label.toLowerCase().includes(foundBy.toLowerCase());
  return (
    <li>
      <RowButton onClick={() => onPick(versions)}>
        <ActivityName art={first.art}>
          {activity.label}
          {showFoundBy && <span className="text-quiet"> ({foundBy})</span>}
        </ActivityName>
        <span className="shrink-0 text-xs text-quiet">{activity.skillName}</span>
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
  /** The earlier days Another day lists. Without any, it isn't offered. */
  otherDays: readonly OtherDay[];
  /** The earlier day it opens with, if any. */
  forDay: OtherDay | null;
  /** The player picked an earlier day, or null for today. */
  onDay?: (day: OtherDay | null) => void;
  /** The day picked isn't listed any more: load the list again. */
  onStale: () => Promise<void>;
  onChange: (a: ActivityOption) => void;
  onCancel: () => void;
  /** `answer` is what the player said to the late-night question, or null if it wasn't asked. */
  onLogged: (result: LogActionResponse, answer: LateNightAnswer | null) => void;
}) {
  const { activity, today } = props;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<PickedTime>(null);
  /** The earlier day picked with Another day, by its id, or null for the form's own day. */
  const [otherDayId, setOtherDayId] = useState<string | null>(props.forDay?.id ?? null);
  const otherDay = props.otherDays.find((d) => d.id === otherDayId) ?? null;
  const isLateDay = props.forLateNight && today.lateNight !== null;
  const days = otherDay
    ? { day: otherDay, lateNight: null }
    : isLateDay
      ? { day: today.lateNight!, lateNight: null }
      : { day: today, lateNight: today.lateNight };
  const doneAt = doneAtOf(picked, days);
  // A time before midnight counts for the day that just ended.
  const beforeMidnight = days.lateNight !== null && doneAt !== null && doneAt < new Date(today.times.startsAt);
  const openDay = isLateDay || beforeMidnight ? today.lateNight! : today;
  /** The activity group of each log already on the day this one is for. */
  const logged = otherDay ? otherDay.logged : openDay.logs.map((l) => l.activityGroup);
  /** The day the server's late-night question names, once it has asked. */
  const [askAbout, setAskAbout] = useState<string | null>(null);

  /** The amount waiting for an answer to the late-night question. */
  const [askedAmount, setAskedAmount] = useState<number | null>(null);

  /** The server works out the version again from the amount, when the amount picks it. */
  async function submit(value: number, answer: LateNightAnswer | null) {
    const problem = otherDayId !== null && otherDay === null ? DAY_GONE : timeProblem(picked, days);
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
          ...(otherDay && { dayId: otherDay.id }),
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
      if (body && "error" in body && body.error.code === "DAY_NOT_OPEN") await props.onStale();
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
      lastLogs={today.lastLogs}
      timesThatDay={logged.filter((group) => group === activity.activityGroup).length}
      dayWord={otherDay === null && openDay === today ? "today" : "that day"}
      error={error}
      saving={saving}
      submitLabel={saving ? "Recording…" : "Log it"}
      onChange={props.onChange}
      onCancel={props.onCancel}
      onSubmit={(value) => submit(value, props.answer)}
      when={
        <DoneAtField
          {...days}
          unchanged={otherDay ? "End of the day" : "Now"}
          picked={picked}
          isToday={!isLateDay && otherDay === null}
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
          anotherDay={{
            days: props.otherDays,
            open: otherDayId !== null,
            chosen: otherDay,
            onDay: (day) => {
              setOtherDayId(day && day.id);
              setPicked(null);
              setError(null);
              props.onDay?.(day);
            },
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

/** What the server says too. Shown when the day picked has left the list before the log was sent. */
const DAY_GONE = "That day can't be added to any more. Pick another.";

/**
 * One activity's amount, and which one was done when its versions are different actions. It
 * starts with the amount logged last (startingAmount). Shared by logging and editing a log.
 */
function ActivityForm(props: {
  activity: ActivityOption;
  catalog: readonly ActivityOption[];
  lastLogs: readonly LastLog[];
  /** Filled in by a quest's Turn in button; the player can still change it. */
  turnInAmount?: number | null;
  /** Editing a log: the amount it has, which stays when another action is chosen. */
  loggedAmount?: number;
  /** A small heading over the activity's name. */
  eyebrow?: string;
  /** When it was done, shown under the amount. */
  when: ReactNode;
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
  const versions = useMemo(() => versionsOf(props.catalog, activity), [props.catalog, activity]);
  const [amount, setAmount] = useState(() =>
    String(props.loggedAmount ?? turnInAmount ?? startingAmount(activity, versions, props.lastLogs)),
  );
  const [filledFromQuest, setFilledFromQuest] = useState(turnInAmount !== null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const held = Boolean(props.question);

  /** The version this log will be, which has its own safety note. */
  const version = versionAtAmount(activity, versions, Number(amount));

  function submit() {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return setInvalid("Enter an amount above zero.");
    if (value > activity.maxAmountPerLog) {
      return setInvalid(
        `One log holds up to ${formatAmount(activity.maxAmountPerLog, activity.unit)}. Split longer sessions.`,
      );
    }
    setInvalid(null);
    props.onSubmit(value, version);
  }

  return (
    <Panel as="section" padding="lg" className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <ActivityBadge art={activity.art} />
        <div className="min-w-0">
          {props.eyebrow && <Eyebrow>{props.eyebrow}</Eyebrow>}
          <h2 className="text-xl font-semibold">{shownName(activity)}</h2>
          <p className="text-sm text-quiet">
            {activity.skillName} · {CATEGORY_LABELS[activity.category]}
          </p>
        </div>
      </div>

      <SafetyNote note={version.safetyNote} />

      {!amountPicks(activity) && versions.length > 1 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">Which one did you do?</legend>
          {versions.map((v) => (
            <RadioRow
              key={v.code}
              name="version"
              checked={v.code === activity.code}
              disabled={held}
              onChange={() => {
                props.onChange(v);
                if (props.loggedAmount === undefined) setAmount(String(startingAmount(v, versions, props.lastLogs)));
                setFilledFromQuest(false);
              }}
            >
              {actionName(v)}
            </RadioRow>
          ))}
        </fieldset>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor="amount" className="text-sm font-semibold">
          How much? <span className="font-normal text-quiet">({unitName(activity.unit)})</span>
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
        {filledFromQuest && <FilledFromQuest />}
        <p className="text-xs text-quiet">Up to {formatAmount(activity.maxAmountPerLog, activity.unit)}</p>
      </div>

      {props.when}

      {timesThatDay > 0 && (
        <p className="text-sm">
          Logged {howManyTimes(timesThatDay)} {props.dayWord}. Add another?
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

const howManyTimes = (times: number) => (times === 1 ? "once" : times === 2 ? "twice" : `${times} times`);

/** Under an amount a Turn in link filled in. */
function FilledFromQuest() {
  const inFull = useFirstTime("turn-in-amount");
  return (
    <p className="text-sm">
      {inFull ? "Filled in with what your quest still needs. Change it if you did a different amount." : "What your quest still needs."}
    </p>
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
  day: Pick<OpenDay, "logs" | "logXp">;
  isToday: boolean;
  empty?: string;
  /** Inside the day recap, where the title is a smaller heading. */
  inRecap?: boolean;
  onEdit: (log: LogView) => void;
}) {
  const { logs, logXp } = props.day;
  return (
    <section className="flex flex-col gap-2">
      <LogsHeading title={props.title} xp={logXp} logs={logs} isToday={props.isToday} inRecap={props.inRecap} />
      {props.note && <p className="text-sm text-quiet">{props.note}</p>}
      {logs.some((l) => l.canEdit) && <p className="text-sm text-quiet">Tap a log to change or delete it.</p>}
      {logs.length === 0 ? (
        <p className="text-sm text-quiet">{props.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {[...logs].reverse().map((log) => (
            <LogCard key={log.id} log={log} onEdit={log.canEdit ? () => props.onEdit(log) : undefined} />
          ))}
        </ul>
      )}
    </section>
  );
}

type Edit = { kind: "change"; activityCode: string; amount: number; doneAt?: string } | { kind: "delete" };

/**
 * Editing one log: its activity, amount and time, or deleting it. The server works out what
 * the edit changes, and asks first when it would take back something already earned.
 */
function EditLog(props: {
  log: LogView;
  /** The day the log counts for, which it keeps. */
  day: Pick<OpenDay, "gameDate" | "times">;
  isToday: boolean;
  catalog: ActivitiesResponse;
  onCatalog: (catalog: ActivitiesResponse) => void;
  lastLogs: readonly LastLog[];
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
          <h2 className="text-xl font-semibold">What was it really?</h2>
          <p className="text-sm text-quiet">Logged as {logLine(log)}.</p>
        </div>
        <Button variant="secondary" onClick={() => (activity ? setChoosing(false) : props.onCancel())} className="self-start">
          Back
        </Button>
        <ActivityPicker
          catalog={catalog}
          onCatalog={props.onCatalog}
          // Its own activity again opens on what it was logged as.
          lastLogs={[{ activityCode: log.activityCode, amount: log.amount }, ...props.lastLogs]}
          onPick={(a) => {
            setActivity(a);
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
        lastLogs={props.lastLogs}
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
