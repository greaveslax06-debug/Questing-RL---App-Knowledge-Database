"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS } from "@/lib/categories";
import { TIME_ZONE_HEADER, daySettingsInput } from "@/lib/character";
import { formatAmount, formatDate, formatDuration, formatGameDate, formatTimeOfDay, formatTimeZone } from "@/lib/format";
import { turnInHref } from "@/lib/turnIn";
import type {
  AchievementProgressKind,
  AchievementsView,
  ActiveQuestView,
  ApiError,
  AttributeView,
  CharacterResponse,
  CharacterSheet,
  CompletedQuestView,
  DayView,
  LevelView,
  NewDayChoiceView,
  QuestCardView,
  QuestOfferView,
  QuestSlotView,
  SettingsOutcome,
  SettingsResponse,
  SkillSlotView,
  GameEvent,
  StreakView,
} from "@/lib/types";
import { SleepLength, TimeField, detectTimeZone } from "./DayFields";
import { IntakeCard, YourAnswers } from "./IntakeSettings";
import { MissedDayLink } from "./MissedDayLink";
import { MomentOverlay } from "./Moments";
import { SkillChooser, useSkillCatalog } from "./SkillChooser";
import { Button, Card, ErrorNotice, Eyebrow, Notice, Panel, ProgressBar, Tabs, Tag, ToggleButton, buttonClass, type TabItem } from "./ui";

// The character sheet, in tabs. Renders what the API returns; it works nothing out.

type TabId = "character" | "quests" | "skills" | "achievements";

const TABS: readonly TabItem<TabId>[] = [
  { id: "character", label: "Character" },
  { id: "quests", label: "Quest log" },
  { id: "skills", label: "Skills" },
  { id: "achievements", label: "Achievements" },
];

export function CharacterSheetView() {
  const router = useRouter();
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("character");
  // Moments from loading the sheet: at a new game day, the streak's judged days.
  const [events, setEvents] = useState<GameEvent[]>([]);
  const closeMoments = useCallback(() => setEvents([]), []);
  /** Set when this load moved the character to the device's time zone. */
  const [newTimeZone, setNewTimeZone] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);
  const reload = useCallback(() => setLoads((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // The device's time zone goes along: the server saves it when it has changed.
        const timeZone = detectTimeZone();
        const res = await fetch("/api/character", {
          cache: "no-store",
          headers: timeZone ? { [TIME_ZONE_HEADER]: timeZone } : undefined,
        });
        if (res.status === 404) {
          router.replace("/create");
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as ApiError | null;
          throw new Error(body?.error.message);
        }
        const body = (await res.json()) as CharacterResponse;
        // Only the request that judged the streak's days or saved a new time zone carries
        // those events, and it may be one this effect has since replaced (React runs it
        // twice in development), so its events are kept even then.
        if (body.events.length > 0) setEvents(body.events);
        const moved = body.events.find((e) => e.type === "TIME_ZONE_CHANGED");
        if (moved) setNewTimeZone(moved.timeZone);
        if (!cancelled) setSheet(body.character);
      } catch (e) {
        if (!cancelled) {
          setError((e instanceof Error && e.message) || "Your character sheet didn't load. Refresh to try again.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router, loads]);

  if (error) return <ErrorNotice>{error}</ErrorNotice>;
  if (!sheet) return <p className="py-12 text-center opacity-60">Unrolling your character sheet…</p>;

  const openSkillSlots = sheet.skillSlots.empty.length;
  const moments = events.length > 0 && (
    <MomentOverlay events={events} nextUnlock={sheet.nextUnlock} onDone={closeMoments} />
  );

  const timeZoneNotice = newTimeZone && (
    <Notice role="status" tone="plain">
      Your time zone is now {formatTimeZone(newTimeZone)}.
    </Notice>
  );

  // The new-day choice comes first: keep or swap each unfinished quest.
  if (sheet.newDayChoice) {
    return (
      <>
        {moments}
        {timeZoneNotice}
        <NewDayChoicePanel choice={sheet.newDayChoice} onDone={setSheet} onGone={reload} />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {moments}
      {timeZoneNotice}
      <Link href="/log" className={buttonClass("hero", "xl", "flex flex-col items-center gap-1 text-center")}>
        <span>
          <span aria-hidden="true">⚔️ </span>Log an activity
        </span>
        <span className="font-sans text-sm font-semibold tracking-normal opacity-90">
          Record a deed and earn your XP
        </span>
      </Link>
      <Tabs
        label="Character sheet"
        items={TABS.map((t) => (t.id === "skills" && openSkillSlots > 0 ? { ...t, badge: "Open skill slots" } : t))}
        selected={tab}
        onSelect={setTab}
      />

      <div role="tabpanel">
        {tab === "character" && <CharacterTab sheet={sheet} goTo={setTab} onUpdate={setSheet} />}
        {tab === "quests" && <QuestsTab sheet={sheet} onUpdate={setSheet} />}
        {tab === "skills" && <SkillsTab sheet={sheet} onUpdate={setSheet} />}
        {tab === "achievements" && <AchievementsTab sheet={sheet} />}
      </div>
    </div>
  );
}

function CharacterTab(props: {
  sheet: CharacterSheet;
  goTo: (tab: TabId) => void;
  onUpdate: (sheet: CharacterSheet) => void;
}) {
  const { sheet, goTo, onUpdate } = props;
  const openSkillSlots = sheet.skillSlots.empty.length;
  const offersWaiting = sheet.questSlots.filter((s) => s.offer && !s.quest).length;
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <Eyebrow>{formatGameDate(sheet.gameDate)}</Eyebrow>
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="break-words text-2xl font-bold">{sheet.name}</h1>
          <p className="shrink-0 text-lg font-semibold">Level {sheet.character.level}</p>
        </div>
        <XpBar progress={sheet.character} label="Character XP" />
        <p className="text-sm opacity-70">{sheet.character.totalXp} XP earned in total</p>
        {sheet.nextUnlock && <NextUnlock next={sheet.nextUnlock} />}
      </header>

      <StreakCard streak={sheet.streak} />

      {!sheet.intake.complete && <IntakeCard />}

      <EndDay ended={sheet.dayEnded} />
      {sheet.missedDays.length > 0 && <MissedDayLink days={sheet.missedDays} />}

      {offersWaiting > 0 && (
        <Prompt
          text={offersWaiting === 1 ? "A new quest awaits. Choose your path." : `${offersWaiting} new quests await. Choose your paths.`}
          action="Open the quest log"
          onClick={() => goTo("quests")}
        />
      )}
      {openSkillSlots > 0 && (
        <Prompt
          text={
            openSkillSlots === 1
              ? "You have an open skill slot. Fill it whenever you're ready."
              : `You have ${openSkillSlots} open skill slots. Fill them whenever you're ready.`
          }
          action="Choose skills"
          onClick={() => goTo("skills")}
        />
      )}

      <Attributes attributes={sheet.attributes} />

      <YourDay day={sheet.day} onUpdate={onUpdate} />
      {sheet.intake.complete && <YourAnswers intake={sheet.intake} onUpdate={onUpdate} />}
    </div>
  );
}

/**
 * The main streak: the count, a small Grace icon with the number held, and whether today
 * counts yet. Opening it shows the rest. The count goes up when a day is judged.
 */
function StreakCard({ streak }: { streak: StreakView }) {
  const days = streak.count === 1 ? "1 day" : `${streak.count} days`;
  return (
    <Card as="details" className="flex flex-col gap-2">
      <summary className="cursor-pointer">
        <span className="font-semibold">
          <span aria-hidden="true">🔥 </span>Streak: {days}
        </span>
        <span className="ml-3 text-sm opacity-80" aria-label={`${streak.graceHeld} Ilyra's Grace held`}>
          <span aria-hidden="true">🌅 {streak.graceHeld}</span>
        </span>
        <span className="block text-sm opacity-70">
          {streak.todayMarked ? "Today counts toward your streak." : "Log any activity today to keep your streak going."}
        </span>
      </summary>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="opacity-70">Current streak</dt>
        <dd>{days}</dd>
        <dt className="opacity-70">Personal best</dt>
        <dd>{streak.best === 1 ? "1 day" : `${streak.best} days`}</dd>
        <dt className="opacity-70">Ilyra&apos;s Grace held</dt>
        <dd>{streak.graceHeld}</dd>
        <dt className="opacity-70">Next Grace</dt>
        <dd>
          {streak.graceProgress} of {streak.graceNeeded} days
        </dd>
      </dl>
      {streak.message && <p className="mt-2 text-sm">{streak.message}</p>}
      <p className="mt-2 text-sm italic opacity-80">
        Ilyra, goddess of the dawn, rewards those who keep showing up. Each Grace you hold covers one missed day, so your
        streak lives on.
      </p>
    </Card>
  );
}

/** The six attributes (docs/ATTRIBUTES.md, How Attributes Are Shown). */
function Attributes({ attributes }: { attributes: AttributeView[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Attributes</h2>
      <ul className="flex flex-col gap-4">
        {attributes.map((a) => (
          <li key={a.code} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-semibold">
                {a.name} {a.level}
              </h3>
              <p className="text-right text-xs opacity-70">
                {a.sessionsToNextLevel === null
                  ? "As high as it goes"
                  : `${a.name} ${a.level + 1} in about ${formatAmount(a.sessionsToNextLevel, "SESSIONS")}`}
              </p>
            </div>
            <ProgressBar
              label={`${a.name} progress`}
              value={a.pointsIntoLevel}
              max={a.pointsForNextLevel ?? a.pointsIntoLevel}
              percent={a.pointsForNextLevel === null ? 100 : (a.pointsIntoLevel / a.pointsForNextLevel) * 100}
            />
            <p className="text-sm opacity-70">{attributeLine(a)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** What the player did, from real logs. It never says who they are (Describe Actions, Not Personality). */
function attributeLine({ builtBy, recent }: AttributeView): string {
  if (recent.logs === 0) return `Built by ${builtBy}.`;
  const logs = recent.logs === 1 ? "1 log" : `${recent.logs} logs`;
  const time =
    recent.minutes === 0 ? "" : recent.allTimed ? `, ${formatDuration(recent.minutes)} in all` : `, including ${formatDuration(recent.minutes)}`;
  const gained = recent.upFrom === null ? "" : ` Up from ${recent.upFrom}.`;
  return `${logs} in the last ${recent.days} days${time}.${gained}`;
}

/** The way into the logout ritual. Ending the day locks nothing, so it stays open afterward. */
function EndDay({ ended }: { ended: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <Link href="/end-day" className={buttonClass("secondary", "lg")}>
        <span aria-hidden="true">🌙 </span>End the day
      </Link>
      <p className="text-sm opacity-70">
        {ended
          ? "You've ended today. Anything else you do still counts."
          : "Add what's left to tell, then see how your day went."}
      </p>
    </div>
  );
}

const SETTINGS_NOTICES: Record<SettingsOutcome, string> = {
  SAVED: "Saved.",
  NOTHING_CHANGED: "Nothing changed.",
};

function YourDay({ day, onUpdate }: { day: DayView; onUpdate: (sheet: CharacterSheet) => void }) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  function saved(response: SettingsResponse) {
    setEditing(false);
    setNotice(SETTINGS_NOTICES[response.outcome]);
    onUpdate(response.character);
  }

  return (
    <section className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Your day</h2>
        {!editing && (
          <Button
            variant="secondary"
            size="xs"
            onClick={() => {
              setNotice(null);
              setEditing(true);
            }}
          >
            Change sleep
          </Button>
        )}
      </div>
      <p className="opacity-80">
        Sleep {formatTimeOfDay(day.bedtime)} to {formatTimeOfDay(day.wakeTime)}, {formatTimeZone(day.timeZone)}
      </p>
      {notice && <p role="status" className="opacity-80">{notice}</p>}
      {editing && <SleepEditor day={day} onCancel={() => setEditing(false)} onSaved={saved} />}
    </section>
  );
}

function SleepEditor(props: {
  day: DayView;
  onCancel: () => void;
  onSaved: (response: SettingsResponse) => void;
}) {
  const [bedtime, setBedtime] = useState(props.day.bedtime);
  const [wakeTime, setWakeTime] = useState(props.day.wakeTime);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setError(null);
    const parsed = daySettingsInput.safeParse({ bedtime, wakeTime });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Some details need another look.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/character/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = (await res.json().catch(() => null)) as SettingsResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onSaved(body);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <Panel className="flex flex-col gap-3">
      <p className="opacity-80">
        Your usual sleep. It applies straight away and doesn&apos;t change when your day begins: that&apos;s always
        midnight, in the time zone of your device.
      </p>
      <div className="flex gap-4">
        <TimeField id="settingsBedtime" label="Bedtime" value={bedtime} onChange={setBedtime} />
        <TimeField id="settingsWakeTime" label="Wake time" value={wakeTime} onChange={setWakeTime} />
      </div>
      <SleepLength bedtime={bedtime} wakeTime={wakeTime} />
      <ErrorNotice>{error}</ErrorNotice>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={props.onCancel}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving} className="flex-1">
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// New-day choice
// ---------------------------------------------------------------------------

function NewDayChoicePanel(props: {
  choice: NewDayChoiceView;
  onDone: (sheet: CharacterSheet) => void;
  /** The choice isn't waiting any more: it was answered elsewhere, or midnight passed. */
  onGone: () => void;
}) {
  const [swaps, setSwaps] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const single = props.choice.quests.length === 1;

  function toggle(id: string, swap: boolean) {
    const next = new Set(swaps);
    if (swap) next.add(id);
    else next.delete(id);
    setSwaps(next);
  }

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/quests/new-day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          choices: props.choice.quests.map((q) => ({ questId: q.id, choice: swaps.has(q.id) ? "SWAP" : "KEEP" })),
        }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onDone(body.character);
        return;
      }
      if (body && "error" in body && body.error.code === "NO_CHOICE_WAITING") {
        props.onGone();
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <Panel as="section" tone="accent" aria-labelledby="new-day-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Eyebrow>{formatGameDate(props.choice.gameDate)}</Eyebrow>
        <h2 id="new-day-title" className="text-lg font-semibold">A new day dawns</h2>
        <p className="text-sm opacity-80">
          {single
            ? "Your quest is still waiting. Keep it, or swap it for a fresh set of cards. Today is the only time to swap it."
            : "Your quests are still waiting. Keep each one, or swap it for a fresh set of cards. Today is the only time to swap them."}
        </p>
      </div>
      {props.choice.quests.map((q) => (
        <Card as="fieldset" flat key={q.id} className="flex flex-col gap-2">
          <legend className="sr-only">{q.activityName}</legend>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{q.activityName}</span>
            <XpReward xp={q.xpReward} />
          </div>
          <p className="text-sm opacity-80">
            {formatAmount(q.progress, q.unit)} of {formatAmount(q.targetAmount, q.unit)} so far
          </p>
          <div className="grid grid-cols-2 gap-2">
            <ToggleButton selected={!swaps.has(q.id)} onClick={() => toggle(q.id, false)}>
              Keep
            </ToggleButton>
            <ToggleButton selected={swaps.has(q.id)} onClick={() => toggle(q.id, true)}>
              Swap
            </ToggleButton>
          </div>
          {swaps.has(q.id) && q.progress > 0 && (
            <p className="text-xs opacity-70">Swapping lets this quest go, along with its progress.</p>
          )}
        </Card>
      ))}
      <ErrorNotice>{error}</ErrorNotice>
      <Button size="lg" onClick={submit} disabled={saving}>
        {saving ? "Setting out…" : "Begin the day"}
      </Button>
    </Panel>
  );
}

/** A quest's character XP reward, in the accent. */
function XpReward({ xp }: { xp: number }) {
  return <span className="shrink-0 text-sm font-semibold text-accent">{xp} XP</span>;
}

/** A quest card's flavor line and who says it. */
function MentorLine({ mentor }: { mentor: { line: string; speaker: string } }) {
  return (
    <p className="text-sm italic opacity-80">
      “{mentor.line}” <span className="not-italic opacity-70">— {mentor.speaker}</span>
    </p>
  );
}

function NextUnlock({ next }: { next: NonNullable<CharacterSheet["nextUnlock"]> }) {
  const parts = [
    next.questSlots > 0 ? (next.questSlots === 1 ? "a new quest slot" : `${next.questSlots} new quest slots`) : null,
    next.skillSlots > 0 ? (next.skillSlots === 1 ? "a new skill slot" : `${next.skillSlots} new skill slots`) : null,
  ].filter(Boolean);
  return (
    <p className="text-sm">
      <span className="font-semibold text-accent">Next unlock:</span> Level {next.level} brings {parts.join(" and ")}.
    </p>
  );
}

function Prompt(props: { text: string; action: string; onClick: () => void }) {
  return (
    <Panel tone="accent" className="flex items-center justify-between gap-3">
      <p className="text-sm">{props.text}</p>
      <Button size="sm" onClick={props.onClick} className="shrink-0">
        {props.action}
      </Button>
    </Panel>
  );
}

/** A character level bar, or with `mastery` a skill's mastery bar ("Level" only ever means the character). */
function XpBar({ progress, label, mastery = false }: { progress: LevelView; label: string; mastery?: boolean }) {
  const { xpIntoLevel, xpForNextLevel, xpOwed } = progress;
  const percent = xpForNextLevel ? Math.min(100, (xpIntoLevel / xpForNextLevel) * 100) : 100;
  // XP owed (docs/CHARACTER_AND_MASTERY.md): a striped stretch the next XP fills first.
  const owedPercent = xpOwed > 0 ? Math.min(100, Math.max(6, (xpOwed / (xpForNextLevel ?? xpOwed)) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1">
      <ProgressBar
        label={label}
        value={xpIntoLevel}
        max={xpForNextLevel ?? xpIntoLevel}
        percent={xpOwed > 0 ? owedPercent : percent}
        striped={xpOwed > 0}
        valueText={xpOwed > 0 ? `${xpOwed} XP owed before progress resumes` : undefined}
      />
      <p className="text-xs opacity-70">
        {xpOwed > 0
          ? `${xpOwed} XP owed from a corrected log. Earn it back, and your progress toward the next level resumes.`
          : mastery
            ? xpForNextLevel === null
              ? "Highest mastery reached"
              : `${xpIntoLevel} / ${xpForNextLevel} mastery XP to Mastery ${progress.level + 1}`
            : xpForNextLevel === null
              ? "Max level reached"
              : `${xpIntoLevel} / ${xpForNextLevel} XP to the next level`}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quest log
// ---------------------------------------------------------------------------

function QuestsTab({ sheet, onUpdate }: { sheet: CharacterSheet; onUpdate: (sheet: CharacterSheet) => void }) {
  return (
    <section className="flex flex-col gap-5">
      <h2 className="text-lg font-semibold">Quest log</h2>
      {sheet.questSlots.map((slot) => (
        <QuestSlot key={slot.slotIndex} slot={slot} onUpdate={onUpdate} />
      ))}
      <CompletedQuests quests={sheet.completedQuests} />
    </section>
  );
}

function QuestSlot({ slot, onUpdate }: { slot: QuestSlotView; onUpdate: (sheet: CharacterSheet) => void }) {
  if (slot.quest) return <ActiveQuest quest={slot.quest} />;
  if (slot.offer) return <QuestOffer offer={slot.offer} onUpdate={onUpdate} />;
  return <p className="text-sm opacity-70">You&apos;ve done so much today that no new quests are left to offer. Fresh ones arrive with the new day.</p>;
}

function ActiveQuest({ quest: q }: { quest: ActiveQuestView }) {
  const percent = q.targetAmount > 0 ? Math.min(100, (q.progress / q.targetAmount) * 100) : 0;
  return (
    <Card as="article" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{q.activityName}</h3>
        <XpReward xp={q.xpReward} />
      </div>
      <ProgressBar
        label={`${q.activityName} quest progress`}
        value={q.progress}
        max={q.targetAmount}
        percent={percent}
      />
      <p className="text-sm">
        {formatAmount(q.progress, q.unit)} of {formatAmount(q.targetAmount, q.unit)} · {q.skillName}
      </p>
      <p className="text-xs opacity-60">Activities logged from now on count toward this quest.</p>
      <MentorLine mentor={q.mentor} />
      <Link
        href={turnInHref(q.activityCode, q.remaining)}
        aria-label={`Turn in ${q.activityName}`}
        className={buttonClass("secondary", "sm", "self-start")}
      >
        Turn in
      </Link>
    </Card>
  );
}

function QuestOffer({ offer, onUpdate }: { offer: QuestOfferView; onUpdate: (sheet: CharacterSheet) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: "pick" | "reroll", position: number) {
    setBusy(`${action}-${position}`);
    setError(null);
    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(offer.id)}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ position }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        onUpdate(body.character);
      } else {
        setError(body && "error" in body ? body.error.message : "That didn't work. Try again.");
      }
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setBusy(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm opacity-70">A new quest awaits. Choose your path:</p>
      {offer.cards.map((card) => (
        <QuestCard
          key={card.position}
          card={card}
          busy={busy}
          onPick={() => act("pick", card.position)}
          onReroll={() => act("reroll", card.position)}
        />
      ))}
      <ErrorNotice>{error}</ErrorNotice>
    </div>
  );
}

function QuestCard(props: { card: QuestCardView; busy: string | null; onPick: () => void; onReroll: () => void }) {
  const { card, busy } = props;
  return (
    <Card as="article" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{card.activityName}</h3>
        <XpReward xp={card.xpReward} />
      </div>
      <p className="text-sm">
        {formatAmount(card.targetAmount, card.unit)} · {card.skillName} ({CATEGORY_LABELS[card.category]})
      </p>
      <MentorLine mentor={card.mentor} />
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={props.onReroll}
          disabled={busy !== null || card.rerollsLeft <= 0}
        >
          {busy === `reroll-${card.position}` ? "Rerolling…" : card.rerollsLeft > 0 ? "Reroll" : "Rerolled"}
        </Button>
        <Button size="sm" onClick={props.onPick} disabled={busy !== null} className="flex-1">
          {busy === `pick-${card.position}` ? "Accepting…" : "Accept quest"}
        </Button>
      </div>
    </Card>
  );
}

function CompletedQuests({ quests }: { quests: CompletedQuestView[] }) {
  if (quests.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">Completed quests</h3>
      <ul className="flex flex-col gap-1">
        {quests.map((q) => (
          <li key={q.id} className="flex items-baseline justify-between gap-3 text-sm">
            <span>
              ✓ {q.activityName} · {formatAmount(q.targetAmount, q.unit)}
            </span>
            <span className="shrink-0 opacity-70">+{q.xpPaid} XP</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

function SkillsTab({ sheet, onUpdate }: { sheet: CharacterSheet; onUpdate: (sheet: CharacterSheet) => void }) {
  const [filling, setFilling] = useState<number | null>(null);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">
        Skills <span className="text-sm font-normal opacity-60">({sheet.skillSlots.slots.length} of {sheet.skillSlots.unlocked} slots filled)</span>
      </h2>
      {/* Open slots come first and stand out, so they're the first thing seen. */}
      {sheet.skillSlots.empty.map((slotIndex) =>
        filling === slotIndex ? (
          <FillSlot
            key={slotIndex}
            slotIndex={slotIndex}
            slotted={new Set(sheet.skillSlots.slots.map((s) => s.skillId))}
            onCancel={() => setFilling(null)}
            onFilled={(next) => {
              setFilling(null);
              onUpdate(next);
            }}
          />
        ) : (
          <Panel key={slotIndex} tone="open" className="flex items-center justify-between gap-3">
            <span className="flex flex-col gap-1">
              <span className="flex items-center gap-2">
                <Tag>New</Tag>
                <span className="font-semibold">Open skill slot</span>
              </span>
              <span className="text-xs opacity-80">Ready for a skill you want to master.</span>
            </span>
            <Button size="sm" disabled={filling !== null} onClick={() => setFilling(slotIndex)} className="shrink-0">
              Choose a skill
            </Button>
          </Panel>
        ),
      )}
      <ul className="flex flex-col gap-2">
        {sheet.skillSlots.slots.map((s) => (
          <SkillRow key={s.slotIndex} skill={s} />
        ))}
      </ul>
    </section>
  );
}

function FillSlot(props: {
  slotIndex: number;
  slotted: ReadonlySet<string>;
  onCancel: () => void;
  onFilled: (sheet: CharacterSheet) => void;
}) {
  const { catalog, error: catalogError } = useSkillCatalog();
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!picked) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/skill-slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotIndex: props.slotIndex, skillId: picked }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onFilled(body.character);
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <Panel className="flex flex-col gap-3">
      <p className="font-semibold">Choose a skill for this slot</p>
      {catalog ? (
        <SkillChooser
          catalog={catalog}
          selected={picked ? [picked] : []}
          unavailable={props.slotted}
          max={1}
          onToggle={(id) => setPicked(picked === id ? null : id)}
        />
      ) : (
        <p className="text-sm opacity-60">{catalogError ?? "Gathering the skill scrolls…"}</p>
      )}
      <ErrorNotice>{error}</ErrorNotice>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={props.onCancel} className="text-sm">
          Not now
        </Button>
        <Button onClick={save} disabled={!picked || saving} className="flex-1 text-sm">
          {saving ? "Saving…" : "Train this skill"}
        </Button>
      </div>
    </Panel>
  );
}

function SkillRow({ skill }: { skill: SkillSlotView }) {
  return (
    <Card as="li" className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{skill.name}</span>
        <span className="shrink-0 text-sm opacity-80">{skill.unlocked ? `Mastery ${skill.progress.level}` : "Not started"}</span>
      </div>
      <p className="text-xs opacity-60">{CATEGORY_LABELS[skill.category]}</p>
      {skill.unlocked ? (
        <XpBar progress={skill.progress} label={`${skill.name} mastery XP`} mastery />
      ) : (
        <p className="text-xs opacity-70">Log any {skill.name} activity to reach Mastery 1.</p>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

// docs/ACHIEVEMENT_SYSTEM.md, Display (v0.5, minimal): two short lists, the last few earned
// (newest first, with the date) and under them the started ones closest to finished. "See
// all" opens every started achievement, closest first, then every earned one, newest first.
// Started ones are greyed out with a slim, muted bar and show only the title; a tap shows the
// description, the XP and the numbers. The server sends both lists in order with their
// numbers; this only picks how many to draw.

/** How many of each list the tab shows before "See all" (Display). */
const ACHIEVEMENTS_SHOWN = 3;

function AchievementsTab({ sheet }: { sheet: CharacterSheet }) {
  const [showAll, setShowAll] = useState(false);
  const { inProgress, earned } = sheet.achievements;
  const timeZone = sheet.day.timeZone;
  const hasMore = inProgress.length > ACHIEVEMENTS_SHOWN || earned.length > ACHIEVEMENTS_SHOWN;

  if (inProgress.length === 0 && earned.length === 0) {
    return (
      <section className="flex flex-col gap-5">
        <h2 className="text-lg font-semibold">Achievements</h2>
        <p className="text-sm opacity-70">
          Your deeds will be recorded here. Complete quests, keep your streak and grow your skills, and the
          achievements you&apos;re working toward will appear.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold">Achievements</h2>
        {hasMore ? (
          <Button variant="link" onClick={() => setShowAll((all) => !all)} className="text-sm" aria-expanded={showAll}>
            {showAll ? "Show fewer" : "See all"}
          </Button>
        ) : null}
      </div>
      {showAll ? (
        <>
          <StartedAchievements title="In progress" items={inProgress} />
          <EarnedAchievements title="Earned" items={earned} timeZone={timeZone} />
        </>
      ) : (
        <>
          <EarnedAchievements title="Recently earned" items={earned.slice(0, ACHIEVEMENTS_SHOWN)} timeZone={timeZone} />
          <StartedAchievements title="Closest to finished" items={inProgress.slice(0, ACHIEVEMENTS_SHOWN)} />
        </>
      )}
    </section>
  );
}

/** "Level 7 of 10", read out for the bar. */
function achievementValueText(kind: AchievementProgressKind, current: number, target: number): string {
  switch (kind) {
    case "level":
      return `Level ${current} of ${target}`;
    case "streak":
      return `${current} of ${target} streak days`;
    case "quests":
      return `${current} of ${target} quests completed`;
    case "mastery":
      return `Mastery ${current} of ${target}`;
  }
}

function StartedAchievements({ title, items }: { title: string; items: AchievementsView["inProgress"] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">
        {items.map((a) => (
          <StartedAchievement key={a.code} achievement={a} />
        ))}
      </ul>
    </section>
  );
}

/** A started achievement: greyed out, title and slim bar; a tap shows the rest. */
function StartedAchievement({ achievement: a }: { achievement: AchievementsView["inProgress"][number] }) {
  const [open, setOpen] = useState(false);
  const valueText = achievementValueText(a.progressKind, a.current, a.target);
  return (
    <li className="rounded-lg border border-current/15 bg-current/5">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${a.title}: ${valueText}`}
        className="group flex w-full flex-col gap-2 px-3 py-2 text-left"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-semibold opacity-60">{a.title}</span>
          <span
            className={
              open
                ? "shrink-0 text-xs tabular-nums opacity-70"
                : "invisible shrink-0 text-xs tabular-nums opacity-70 group-hover:visible group-focus-visible:visible"
            }
          >
            {a.current}/{a.target}
          </span>
        </span>
        <ProgressBar
          label={`${a.title} progress`}
          value={a.current}
          max={a.target}
          percent={a.target > 0 ? (a.current / a.target) * 100 : 0}
          valueText={valueText}
          tone={a.progressKind}
          slim
          muted
        />
      </button>
      {open ? (
        <div className="flex flex-col gap-1 px-3 pb-3 text-sm">
          <p className="opacity-80">{a.description}</p>
          <p className="flex items-baseline justify-between gap-3 text-xs">
            <span className="opacity-70">{valueText}</span>
            {a.xpReward > 0 ? <XpReward xp={a.xpReward} /> : null}
          </p>
        </div>
      ) : null}
    </li>
  );
}

function EarnedAchievements(props: { title: string; items: AchievementsView["earned"]; timeZone: string }) {
  if (props.items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">{props.title}</h3>
      <ul className="flex flex-col gap-2">
        {props.items.map((a) => (
          <Card as="li" key={a.code} padding="sm" className="flex flex-col gap-0.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                <span aria-hidden="true">🏆 </span>
                {a.title}
              </span>
              <span className="shrink-0 text-xs opacity-70">{formatDate(a.unlockedAt, props.timeZone)}</span>
            </div>
            <p className="text-sm opacity-80">{a.description}</p>
            {a.xpReward > 0 ? <p className="text-xs font-semibold text-accent">+{a.xpReward} XP</p> : null}
          </Card>
        ))}
      </ul>
    </section>
  );
}
