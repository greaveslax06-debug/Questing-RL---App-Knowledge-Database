"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatGameDate } from "@/lib/format";
import type { ActivitiesResponse, ApiError, DayCloseView, EndDayResponse, LateNightAnswer, TodayLogs } from "@/lib/types";
import { LateNightQuestion, Logbook, fetchTodayLogs, useLogbook } from "./Logbook";
import { MissedDayLink } from "./MissedDayLink";
import { MomentOverlay } from "./Moments";
import { Button, Card, ErrorNotice, Eyebrow, Notice, Panel, InlineIcon, buttonClass, type GameIconName } from "./ui";

// End the day (docs/LOGOUT_RITUAL.md): the day recap, the logout log, then a short close. The day is
// recorded as ended when the player moves on to the close, with or without logging more.
// After midnight it first asks which day is ending. The server works out the date and
// everything the close shows. Nobody is signed out.

/** Next.js keeps a visited page's state, so the key starts each new visit at the recap. */
export function EndDayScreen() {
  return <EndDayVisit key={useRouter().bfcacheId} />;
}

function EndDayVisit() {
  const { catalog, today, setToday, error } = useLogbook();
  const [ended, setEnded] = useState<EndDayResponse | null>(null);

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!catalog || !today) return <p className="py-12 text-center text-quiet">Lighting the evening lantern…</p>;
  if (ended) return <DayClose result={ended} />;
  return <LogoutLog catalog={catalog} today={today} onToday={setToday} onEnded={setEnded} />;
}

function LogoutLog(props: {
  catalog: ActivitiesResponse;
  today: TodayLogs;
  onToday: (today: TodayLogs) => void;
  onEnded: (result: EndDayResponse) => void;
}) {
  const { today } = props;
  /** The day this visit set out to end, or null while the late-night question waits. */
  const [chosenDay, setChosenDay] = useState<string | null>(today.lateNight ? null : today.gameDate);
  const ending = chosenDay ?? (today.lateNight ? null : today.gameDate);
  const [answer, setAnswer] = useState<LateNightAnswer | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function end(day: string) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      // The page may have been open since before midnight: ask again rather than end a day
      // the player didn't mean.
      const latest = await fetchTodayLogs();
      props.onToday(latest);
      const asExpected = answer === "YES" ? day === latest.lateNight?.gameDate : day === latest.gameDate;
      if (!asExpected) {
        if (day !== latest.lateNight?.gameDate) {
          setNotice(`${formatGameDate(day)} has closed, and its deeds are safe in your chronicle. A new day has begun.`);
        }
        setAnswer(null);
        setChosenDay(latest.lateNight ? null : latest.gameDate);
        setSaving(false);
        return;
      }

      const res = await fetch("/api/day/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answer ? { lateNight: answer } : {}),
      });
      const body = (await res.json().catch(() => null)) as EndDayResponse | ApiError | null;
      if (res.ok && body && "close" in body) {
        props.onEnded(body);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <Link href="/" className={buttonClass("quietLink", "md", "self-start text-sm")}>
          <InlineIcon name="back" />
          Character sheet
        </Link>
        {ending && <Eyebrow>{formatGameDate(ending)}</Eyebrow>}
        <h1 className="text-4xl font-bold">End the day</h1>
      </header>
      {notice && (
        <Notice role="status" tone="plain">
          {notice}
        </Notice>
      )}
      {ending === null && today.lateNight ? (
        <LateNightQuestion
          question={`Are you ending ${formatGameDate(today.lateNight.gameDate)}?`}
          disabled={false}
          onAnswer={(given) => {
            setNotice(null);
            setAnswer(given);
            setChosenDay(given === "YES" && today.lateNight ? today.lateNight.gameDate : today.gameDate);
          }}
        />
      ) : (
        <Logbook catalog={props.catalog} today={today} onToday={props.onToday} answer={answer} recapOf={ending ?? today.gameDate}>
          <Panel as="section" tone="accent" padding="lg" className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">What else did you do {answer === "YES" ? "that day" : "today"}?</h2>
            <p className="text-sm text-quiet">
              Add anything you haven&apos;t logged yet. Nothing more to add? That&apos;s fine too.
            </p>
            <ErrorNotice>{error}</ErrorNotice>
            <Button size="lg" disabled={saving} onClick={() => end(ending ?? today.gameDate)}>
              {saving ? "Closing the day…" : "That's everything, end the day"}
            </Button>
          </Panel>
          {today.missedDays.length > 0 && <MissedDayLink days={today.missedDays} from="end-day" />}
        </Logbook>
      )}
    </div>
  );
}

/** The close: what the day added up to. Everything in it comes from the server. */
function DayClose({ result }: { result: EndDayResponse }) {
  const { close, character } = result;
  const [events, setEvents] = useState(result.events);
  const closeMoments = useCallback(() => setEvents([]), []);

  return (
    <div className="flex flex-col gap-6">
      {events.length > 0 && <MomentOverlay events={events} nextUnlock={character.nextUnlock} onDone={closeMoments} />}
      <CloseSummary close={close} streakLine={streakLine(close)} />

      <div className="flex flex-col gap-3 text-center">
        <p className="text-sm text-quiet">
          Rest well, {character.name}. If you remember another deed, you can still log it.
        </p>
        <Link href="/" className={buttonClass("primary", "lg")}>
          Back to your character sheet
        </Link>
      </div>
    </div>
  );
}

/** What a day added up to, shared with finishing yesterday. */
export function CloseSummary({ close, streakLine }: { close: DayCloseView; streakLine: string }) {
  const quests = close.questsCompleted;
  return (
    <>
      <header className="flex flex-col gap-1 text-center">
        <Eyebrow>{formatGameDate(close.gameDate)}</Eyebrow>
        <h1 className="text-4xl font-bold">The day is done</h1>
      </header>

      <dl className="flex flex-col gap-3">
        <CloseRow icon="sparkle" label="XP earned" value={`${close.xpEarned} XP`} />
        <CloseRow icon="scroll" label="Quests completed" value={String(quests.length)}>
          {quests.length > 0 && quests.map((q) => q.activityName).join(", ")}
        </CloseRow>
        <CloseRow icon="flame" label="Streak" value={close.streak.count === 1 ? "1 day" : `${close.streak.count} days`}>
          {streakLine}
        </CloseRow>
      </dl>
    </>
  );
}

function streakLine({ today, streak }: DayCloseView): string {
  const day = today ? "Today" : "That day";
  return streak.dayMarked
    ? `${day} counts toward your streak.`
    : `Nothing is logged for ${today ? "today" : "that day"} yet. Any activity you add will count toward your streak.`;
}

function CloseRow(props: { icon: GameIconName; label: string; value: string; children?: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="font-semibold">
          <InlineIcon name={props.icon} className="text-accent" />
          {props.label}
        </dt>
        <dd className="shrink-0 font-semibold text-accent">{props.value}</dd>
      </div>
      {props.children && <dd className="text-sm text-quiet">{props.children}</dd>}
    </Card>
  );
}
