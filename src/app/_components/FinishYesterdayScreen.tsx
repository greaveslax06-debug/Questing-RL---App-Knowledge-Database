"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TAKE_CARE_LINE, formatClock, formatGameDate, formatWeekday } from "@/lib/format";
import { FINISH_YESTERDAY_MAX_ACTIVITIES } from "@/lib/logs";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  DayCloseView,
  FinishYesterdayResponse,
  LastLog,
  OpenDay,
  YesterdayResponse,
} from "@/lib/types";
import { EntryList, LogSummary, type DayEntry } from "./DayEntries";
import { DayRecap } from "./DayRecap";
import { DoneAtField, doneAtOf, timeProblem, type PickedTime } from "./DoneAtField";
import { CloseSummary } from "./EndDayScreen";
import { useGameState } from "./GameState";
import { ActivityForm, ActivityPicker, LogList } from "./Logbook";
import { LogsHeading } from "./LogCard";
import { MomentOverlay, isStreakEvent } from "./Moments";
import { Button, ErrorNotice, Eyebrow, Panel, InlineIcon, buttonClass } from "./ui";

// Finishing yesterday's logout (docs/LOGOUT_RITUAL.md): yesterday's recap, then what to add to it,
// a review, and the close. Nothing is saved until the review, everything is saved together, and
// it can't be changed afterward. The app sends back the id the server gave the day, never a date.

/** Next.js keeps a visited page's state, so the key starts each new visit at the recap. */
export function FinishYesterdayScreen() {
  return <FinishYesterdayVisit key={useRouter().bfcacheId} />;
}

type Entry = DayEntry & { doneAt: Date | null };

function FinishYesterdayVisit() {
  const { updateSheet, addEvents } = useGameState();
  const [catalog, setCatalog] = useState<ActivitiesResponse | null>(null);
  const [loaded, setLoaded] = useState<YesterdayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const [result, setResult] = useState<FinishYesterdayResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, y] = await Promise.all([fetch("/api/activities"), fetch("/api/day/yesterday", { cache: "no-store" })]);
        if (!a.ok || !y.ok) throw new Error();
        const [activities, yesterday] = [(await a.json()) as ActivitiesResponse, (await y.json()) as YesterdayResponse];
        if (cancelled) return;
        setCatalog(activities);
        setLoaded(yesterday);
      } catch {
        if (!cancelled) setError("Your chronicle didn't open. Refresh the page to try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!catalog || !loaded) return <p className="py-12 text-center text-quiet">Turning back the page…</p>;
  if (result) return <YesterdayClose result={result} />;
  if (gone !== null || loaded.yesterday === null) {
    return (
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <BackLink />
          <h1 className="text-4xl font-bold">Finish yesterday</h1>
        </header>
        <p role="status">{gone ?? "Yesterday is already written in your chronicle. There's nothing left to finish."}</p>
      </div>
    );
  }
  return (
    <YesterdayLog
      dayId={loaded.yesterday.id}
      day={loaded.yesterday.day}
      lastLogs={loaded.lastLogs}
      catalog={catalog}
      onGone={setGone}
      onFinished={(saved) => {
        updateSheet(saved.character);
        // Streak news comes with today's login, on the character sheet. The rest shows here.
        addEvents(saved.events.filter(isStreakEvent));
        setResult({ ...saved, events: saved.events.filter((e) => !isStreakEvent(e)) });
      }}
    />
  );
}

function BackLink() {
  return (
    <Link href="/" className={buttonClass("quietLink", "md", "self-start text-sm")}>
      <InlineIcon name="back" />
      Character sheet
    </Link>
  );
}

/** The recap and what to add, one activity's form, or the review. The list lives here until it's saved. */
function YesterdayLog(props: {
  dayId: string;
  day: OpenDay;
  lastLogs: readonly LastLog[];
  catalog: ActivitiesResponse;
  onGone: (message: string) => void;
  onFinished: (result: FinishYesterdayResponse) => void;
}) {
  const { day, catalog } = props;
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  const [nextKey, setNextKey] = useState(0);
  const [picked, setPicked] = useState<ActivityOption | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const weekday = formatWeekday(day.gameDate);
  const full = entries.length >= FINISH_YESTERDAY_MAX_ACTIVITIES;

  // Each step starts at the top. The button that opened it may be far down the page.
  const step = picked ? "FORM" : reviewing ? "REVIEW" : "RECAP";
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/day/yesterday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayId: props.dayId,
          activities: entries.map((e) => ({
            activityCode: e.activity.code,
            amount: e.amount,
            ...(e.doneAt && { doneAt: e.doneAt.toISOString() }),
          })),
        }),
      });
      const body = (await res.json().catch(() => null)) as FinishYesterdayResponse | ApiError | null;
      if (res.ok && body && "close" in body) return props.onFinished(body);
      if (body && "error" in body && body.error.code === "DAY_NOT_OPEN") return props.onGone(body.error.message);
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  const header = (back: React.ReactNode, title: string) => (
    <header className="flex flex-col gap-1">
      {back}
      <Eyebrow>{formatGameDate(day.gameDate)}</Eyebrow>
      <h1 className="text-4xl font-bold">{title}</h1>
    </header>
  );

  if (picked) {
    const sameActivity = (l: { activityGroup: string }) => l.activityGroup === picked.activityGroup;
    return (
      <div className="flex flex-col gap-6">
        {header(null, "Finish yesterday")}
        <AddForm
          activity={picked}
          day={day}
          catalog={catalog}
          lastLogs={props.lastLogs}
          timesThatDay={day.logs.filter(sameActivity).length + entries.filter((e) => sameActivity(e.activity)).length}
          onChange={setPicked}
          onCancel={() => setPicked(null)}
          onAdd={(entry) => {
            setEntries([...entries, { ...entry, key: nextKey }]);
            setNextKey(nextKey + 1);
            setPicked(null);
          }}
        />
      </div>
    );
  }

  if (reviewing) {
    return (
      <div className="flex flex-col gap-6">
        {header(null, "Does this look right?")}
        <Panel as="section" tone="accent" padding="lg" className="flex flex-col gap-3">
          {entries.length > 0 ? (
            <EntryList entries={entries} />
          ) : (
            <p>You&apos;re adding nothing more to {weekday}. That&apos;s fine too.</p>
          )}
          <p className="text-sm text-quiet">
            Once {weekday} is finished, it&apos;s written in your chronicle and can&apos;t be changed.
          </p>
          <ErrorNotice>{error}</ErrorNotice>
          <Button size="lg" disabled={saving} onClick={() => void save()}>
            {saving ? "Writing it down…" : `Finish ${weekday}`}
          </Button>
          <Button variant="secondary" size="lg" disabled={saving} onClick={() => setReviewing(false)}>
            Go back
          </Button>
        </Panel>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header(<BackLink />, "Finish yesterday")}
      <DayRecap day={day} isToday={false}>
        <LogList title="Activities" inRecap day={day} isToday={false} onEdit={() => {}} />
      </DayRecap>
      <Panel as="section" tone="accent" padding="lg" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">What else did you do on {weekday}?</h2>
        {entries.length > 0 && (
          <EntryList entries={entries} onRemove={(key) => setEntries(entries.filter((e) => e.key !== key))} />
        )}
        <p className="text-sm text-quiet">
          {full
            ? "That's as much as one day can take at once."
            : entries.length > 0
              ? "Anything else? You can only finish the day once, so add it all first."
              : "Add anything you didn't log. It counts as if you'd logged it on time, quests included. Nothing to add? That's fine too."}
        </p>
        <Button
          size="lg"
          onClick={() => {
            setError(null);
            setReviewing(true);
          }}
        >
          {entries.length > 0 ? "Review and finish" : "Nothing to add"}
        </Button>
      </Panel>
      {!full && <ActivityPicker catalog={catalog} lastLogs={props.lastLogs} onPick={setPicked} />}
    </div>
  );
}

/** One activity to add, with when it was done. The end of the day unless the player picks a time. */
function AddForm(props: {
  activity: ActivityOption;
  day: OpenDay;
  catalog: ActivitiesResponse;
  lastLogs: readonly LastLog[];
  timesThatDay: number;
  onChange: (activity: ActivityOption) => void;
  onCancel: () => void;
  onAdd: (entry: Omit<Entry, "key">) => void;
}) {
  const [picked, setPicked] = useState<PickedTime>(null);
  const [error, setError] = useState<string | null>(null);
  const days = { day: props.day, lateNight: null };
  return (
    <ActivityForm
      activity={props.activity}
      catalog={props.catalog.activities}
      lastLogs={props.lastLogs}
      timesThatDay={props.timesThatDay}
      dayWord="that day"
      error={error}
      submitLabel="Add it"
      onChange={props.onChange}
      onCancel={props.onCancel}
      onSubmit={(amount, version) => {
        const problem = timeProblem(picked, days);
        if (problem) return setError(problem);
        const doneAt = doneAtOf(picked, days);
        const when = doneAt ? `Finished at ${formatClock(doneAt.toISOString())}` : "End of the day";
        props.onAdd({ activity: version, amount, doneAt, when });
      }}
      when={
        <DoneAtField
          {...days}
          unchanged="End of the day"
          picked={picked}
          isToday={false}
          disabled={false}
          onPick={(next) => {
            setPicked(next);
            setError(null);
          }}
        />
      }
    />
  );
}

/** The close, with what the added activities gave. Everything in it comes from the server. */
function YesterdayClose({ result }: { result: FinishYesterdayResponse }) {
  const { close, character, logs, logXp } = result;
  const [events, setEvents] = useState(result.events);
  const closeMoments = useCallback(() => setEvents([]), []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {events.length > 0 && <MomentOverlay events={events} nextUnlock={character.nextUnlock} onDone={closeMoments} />}
      <CloseSummary close={close} streakLine={streakLine(close)} />
      {logs.length > 0 && (
        <section className="flex flex-col gap-2">
          <LogsHeading title="What you added" xp={logXp} logs={logs} isToday={false} />
          <LogSummary logs={logs} />
        </section>
      )}
      {logs.some((l) => l.safetyNote) && <p className="text-center text-sm">{TAKE_CARE_LINE}</p>}
      <div className="flex flex-col gap-3 text-center">
        <p className="text-sm text-quiet">That page is turned, {character.name}. A new day awaits.</p>
        <Link href="/" className={buttonClass("primary", "lg")}>
          Begin today
        </Link>
      </div>
    </div>
  );
}

function streakLine({ streak }: DayCloseView): string {
  if (streak.dayMarked) return "That day counts toward your streak.";
  if (streak.count > 0) return "Nothing was logged that day, and Ilyra's Grace kept your streak alive.";
  return "Nothing was logged that day. Any deed today begins a new streak.";
}
