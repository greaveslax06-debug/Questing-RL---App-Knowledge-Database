"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TAKE_CARE_LINE, formatGameDate } from "@/lib/format";
import { MISSED_DAY_MAX_ACTIVITIES } from "@/lib/logs";
import type {
  ActivitiesResponse,
  ActivityOption,
  ApiError,
  FillMissedDayResponse,
  FilledDayView,
  GameEvent,
  LastLog,
  MissedDayView,
  MissedDaysResponse,
} from "@/lib/types";
import { EntryList, LogSummary, type DayEntry as Entry } from "./DayEntries";
import { LogsHeading } from "./LogCard";
import { ActivityForm, ActivityPicker } from "./Logbook";
import { MomentOverlay } from "./Moments";
import { Button, Card, ErrorNotice, Eyebrow, Notice, Panel, InlineIcon, buttonClass } from "./ui";

// Missed Day Entry (docs/LOGOUT_RITUAL.md): pick one of the days the server lists, add
// everything done that day, and save it together. Nothing is saved until then, and a saved
// day can't be opened again. The app sends the day's id, never a date; the server works out
// the XP, the streak and the rest.

/** Next.js keeps a visited page's state, so the key starts each new visit at the list of days. */
export function MissedDayScreen({ fromEndDay }: { fromEndDay: boolean }) {
  return <MissedDayVisit key={useRouter().bfcacheId} fromEndDay={fromEndDay} />;
}

async function fetchMissedDays(): Promise<MissedDaysResponse> {
  const res = await fetch("/api/missed-days", { cache: "no-store" });
  if (!res.ok) throw new Error();
  return (await res.json()) as MissedDaysResponse;
}

function MissedDayVisit({ fromEndDay }: { fromEndDay: boolean }) {
  const [catalog, setCatalog] = useState<ActivitiesResponse | null>(null);
  const [missed, setMissed] = useState<MissedDaysResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [chosen, setChosen] = useState<MissedDayView | null>(null);
  const [result, setResult] = useState<FillMissedDayResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, list] = await Promise.all([fetch("/api/activities"), fetchMissedDays()]);
        if (!a.ok) throw new Error();
        const activities = (await a.json()) as ActivitiesResponse;
        if (cancelled) return;
        setCatalog(activities);
        setMissed(list);
      } catch {
        if (!cancelled) setError("Your chronicle didn't open. Refresh the page to try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!catalog || !missed) return <p className="py-12 text-center text-quiet">Turning back the pages…</p>;
  const { days, lastLogs } = missed;

  if (result) {
    return (
      <DayFilled
        result={result}
        fromEndDay={fromEndDay}
        onAnother={() => {
          setMissed(result);
          setChosen(null);
          setResult(null);
        }}
      />
    );
  }
  if (chosen) {
    return (
      <DayEntry
        day={chosen}
        catalog={catalog}
        lastLogs={lastLogs}
        onBack={() => setChosen(null)}
        onSaved={(saved) => {
          setNotice(null);
          setResult(saved);
        }}
        onGone={async (message) => {
          // The day closed to entry while the page was open: show the days that are left.
          try {
            setMissed(await fetchMissedDays());
            setNotice(message);
            setChosen(null);
          } catch {
            setError("Your chronicle didn't open. Refresh the page to try again.");
          }
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <BackLink fromEndDay={fromEndDay} />
        <h1 className="text-4xl font-bold">Fill in a missed day</h1>
      </header>
      {notice && (
        <Notice role="status" tone="plain">
          {notice}
        </Notice>
      )}
      {days.length === 0 ? (
        <p>Every recent day is already written in your chronicle. Nothing is missing.</p>
      ) : (
        <section className="flex flex-col gap-3">
          <p className="text-sm text-quiet">
            Your deeds still happened, even if they weren&apos;t written down. Which day do you want to fill in?
          </p>
          <ul className="flex flex-col gap-3">
            {days.map((day) => (
              <li key={day.id}>
                <Button
                  variant="secondary"
                  size="lg"
                  className="flex w-full items-baseline justify-between gap-3 text-left"
                  onClick={() => {
                    setNotice(null);
                    setChosen(day);
                  }}
                >
                  <span>{formatGameDate(day.gameDate)}</span>
                  <span className="shrink-0 text-sm font-normal text-quiet">
                    {day.logs.length === 0 ? "Nothing logged" : `${day.logs.length} logged`}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function BackLink({ fromEndDay }: { fromEndDay: boolean }) {
  return (
    <Link href={fromEndDay ? "/end-day" : "/"} className={buttonClass("quietLink", "md", "self-start text-sm")}>
      <InlineIcon name="back" />
      {fromEndDay ? "End the day" : "Character sheet"}
    </Link>
  );
}

/** Adding a day's activities. They stay here until they're saved together. */
function DayEntry(props: {
  day: MissedDayView;
  catalog: ActivitiesResponse;
  lastLogs: readonly LastLog[];
  onBack: () => void;
  onSaved: (result: FillMissedDayResponse) => void;
  onGone: (message: string) => Promise<void>;
}) {
  const { day, catalog } = props;
  const [entries, setEntries] = useState<readonly Entry[]>([]);
  const [nextKey, setNextKey] = useState(0);
  const [picked, setPicked] = useState<ActivityOption | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const full = entries.length >= MISSED_DAY_MAX_ACTIVITIES;

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/missed-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayId: day.id,
          activities: entries.map((e) => ({ activityCode: e.activity.code, amount: e.amount })),
        }),
      });
      const body = (await res.json().catch(() => null)) as FillMissedDayResponse | ApiError | null;
      if (res.ok && body && "filled" in body) {
        props.onSaved(body);
        return;
      }
      if (body && "error" in body && body.error.code === "DAY_NOT_OPEN") {
        await props.onGone(body.error.message);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  if (picked) {
    const group = picked.activityGroup;
    const timesThatDay =
      day.logs.filter((l) => l.activityGroup === group).length +
      entries.filter((e) => e.activity.activityGroup === group).length;
    return (
      <div className="flex flex-col gap-6">
        <DayHeader day={day} />
        <ActivityForm
          activity={picked}
          catalog={catalog.activities}
          lastLogs={props.lastLogs}
          timesThatDay={timesThatDay}
          dayWord="that day"
          error={null}
          submitLabel="Add it"
          onChange={setPicked}
          onCancel={() => setPicked(null)}
          onSubmit={(amount, version) => {
            setEntries([...entries, { key: nextKey, activity: version, amount }]);
            setNextKey(nextKey + 1);
            setPicked(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <DayHeader day={day} onBack={saving ? undefined : props.onBack} />
      <Panel as="section" tone="accent" padding="lg" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">What did you do that day?</h2>
        {entries.length === 0 ? (
          <p className="text-sm text-quiet">
            Add everything you remember, then save it all together. These deeds earn XP and count toward your streak, but
            not toward quests.
          </p>
        ) : (
          <>
            <EntryList
              entries={entries}
              disabled={saving}
              onRemove={(key) => setEntries(entries.filter((e) => e.key !== key))}
            />
            <p className="text-sm text-quiet">
              {full
                ? "That's as much as one entry can hold."
                : "Anything else? Each day can be filled in only once, so add it all before you save."}
            </p>
            <ErrorNotice>{error}</ErrorNotice>
            <Button size="lg" disabled={saving} onClick={save}>
              {saving ? "Writing it down…" : `Save ${formatGameDate(day.gameDate)}`}
            </Button>
          </>
        )}
      </Panel>
      {!full && !saving && <ActivityPicker catalog={catalog} lastLogs={props.lastLogs} onPick={setPicked} />}
      {day.logs.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold">Already logged that day</h2>
          <LogSummary logs={day.logs} />
        </section>
      )}
    </div>
  );
}

function DayHeader({ day, onBack }: { day: MissedDayView; onBack?: () => void }) {
  return (
    <header className="flex flex-col gap-1">
      {onBack && (
        <Button variant="quietLink" onClick={onBack} className="self-start text-sm">
          <InlineIcon name="back" />
          Choose another day
        </Button>
      )}
      <Eyebrow>Fill in a missed day</Eyebrow>
      <h1 className="text-4xl font-bold">{formatGameDate(day.gameDate)}</h1>
    </header>
  );
}

function streakLine({ count, effect }: FilledDayView["streak"]): string {
  if (effect === "ALREADY_MARKED") return "That day already counted toward your streak.";
  // A later day without a log still ended it; that day may be one they can fill in too.
  if (count === 0) return "That day counts now, but a later day with nothing logged still ended that streak.";
  if (effect === "RESTORED") return "That day counts now, and your streak lives on.";
  if (effect === "GRACE_RETURNED") return "That day counts now, and the Grace it used is yours again.";
  return "That day counts toward your streak now.";
}

/** What the saved day gave. Everything in it comes from the server. */
function DayFilled(props: { result: FillMissedDayResponse; fromEndDay: boolean; onAnother: () => void }) {
  const { filled, character, days } = props.result;
  const [events, setEvents] = useState<GameEvent[]>(props.result.events);
  const closeMoments = useCallback(() => setEvents([]), []);
  const { count } = filled.streak;

  return (
    <div className="flex flex-col gap-6">
      {events.length > 0 && <MomentOverlay events={events} nextUnlock={character.nextUnlock} onDone={closeMoments} />}
      <header className="flex flex-col gap-1 text-center">
        <Eyebrow>{formatGameDate(filled.gameDate)}</Eyebrow>
        <h1 className="text-4xl font-bold">Your chronicle remembers</h1>
      </header>
      <section className="flex flex-col gap-2">
        <LogsHeading title="What you added" xp={filled.logXp} logs={filled.logs} isToday={false} forQuests={false} />
        <LogSummary logs={filled.logs} />
      </section>
      {filled.logs.some((l) => l.safetyNote) && <p className="text-center text-sm">{TAKE_CARE_LINE}</p>}
      <Card className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">
            <InlineIcon name="flame" className="text-tone tone-streak" />
            Streak
          </span>
          <span className="shrink-0 font-semibold text-accent">{count === 1 ? "1 day" : `${count} days`}</span>
        </div>
        <p className="text-sm text-quiet">{streakLine(filled.streak)}</p>
      </Card>
      <div className="flex flex-col gap-3 text-center">
        <Link href={props.fromEndDay ? "/end-day" : "/"} className={buttonClass("primary", "lg")}>
          {props.fromEndDay ? "Back to ending the day" : "Back to your character sheet"}
        </Link>
        {days.length > 0 && (
          <Button variant="secondary" size="lg" onClick={props.onAnother}>
            Fill in another day
          </Button>
        )}
      </div>
    </div>
  );
}
