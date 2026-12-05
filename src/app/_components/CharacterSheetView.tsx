"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CATEGORY_LABELS } from "@/lib/categories";
import { daySettingsInput } from "@/lib/character";
import { formatAmount, formatGameDate, formatInstant, formatTimeOfDay } from "@/lib/format";
import type {
  ActiveQuestView,
  ApiError,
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
} from "@/lib/types";
import { SleepLength, TimeField, TimeZoneSelect, detectTimeZone } from "./DayFields";
import { SkillChooser, useSkillCatalog } from "./SkillChooser";

// The character sheet, in tabs. Renders what the API returns; it works nothing out.

const TABS = [
  { id: "character", label: "Character" },
  { id: "quests", label: "Quest log" },
  { id: "skills", label: "Skills" },
  { id: "achievements", label: "Achievements" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const alertClass = "rounded-lg border border-accent/50 bg-accent/10 px-4 py-3 text-sm";

export function CharacterSheetView() {
  const router = useRouter();
  const [sheet, setSheet] = useState<CharacterSheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("character");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/character", { cache: "no-store" });
        if (res.status === 404) {
          router.replace("/create");
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as ApiError | null;
          throw new Error(body?.error.message);
        }
        const body = (await res.json()) as CharacterResponse;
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
  }, [router]);

  if (error) return <p role="alert" className={alertClass}>{error}</p>;
  if (!sheet) return <p className="py-12 text-center opacity-60">Unrolling your character sheet…</p>;

  const openSkillSlots = sheet.skillSlots.empty.length;

  // The new-day choice comes first: keep or swap each unfinished quest.
  if (sheet.newDayChoice) {
    return <NewDayChoicePanel choice={sheet.newDayChoice} onDone={setSheet} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/log"
        className="rounded-lg bg-foreground px-5 py-3 text-center font-semibold text-background"
      >
        Log an activity
      </Link>
      <nav role="tablist" aria-label="Character sheet" className="grid grid-cols-4 gap-1 rounded-lg bg-current/5 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`relative rounded-md px-1 py-2 text-xs font-semibold sm:text-sm ${
              tab === t.id ? "bg-background shadow-sm" : "opacity-70 hover:opacity-100"
            }`}
          >
            {t.label}
            {t.id === "skills" && openSkillSlots > 0 && (
              <span aria-label="Open skill slots" className="absolute right-1 top-1 h-2 w-2 rounded-full bg-accent" />
            )}
          </button>
        ))}
      </nav>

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
        <p className="text-xs uppercase tracking-widest opacity-60">{formatGameDate(sheet.gameDate)}</p>
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="break-words text-2xl font-bold">{sheet.name}</h1>
          <p className="shrink-0 text-lg font-semibold">Level {sheet.character.level}</p>
        </div>
        <XpBar progress={sheet.character} label="Character XP" />
        <p className="text-sm opacity-70">{sheet.character.totalXp} XP earned in total</p>
        {sheet.nextUnlock && <NextUnlock next={sheet.nextUnlock} />}
      </header>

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

      <YourDay day={sheet.day} onUpdate={onUpdate} />
    </div>
  );
}

const SETTINGS_NOTICES: Record<SettingsOutcome, string> = {
  SCHEDULED: "Saved. Your new day begins at your next day change.",
  REPLACED: "Saved. These settings wait for your next day change instead.",
  CANCELLED: "Change cancelled. Your day stays as it is.",
  NOTHING_CHANGED: "Nothing changed.",
};

function YourDay({ day, onUpdate }: { day: DayView; onUpdate: (sheet: CharacterSheet) => void }) {
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  function saved(response: SettingsResponse) {
    setEditing(false);
    setError(null);
    setNotice(SETTINGS_NOTICES[response.outcome]);
    onUpdate(response.character);
  }

  async function cancelChange() {
    setCancelling(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/character/settings", { method: "DELETE" });
      const body = (await res.json().catch(() => null)) as SettingsResponse | ApiError | null;
      if (res.ok && body && "character" in body) saved(body);
      else setError(body && "error" in body ? body.error.message : "That didn't go through. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setCancelling(false);
  }

  return (
    <section className="flex flex-col gap-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Your day</h2>
        {!editing && !day.changeLockedUntil && (
          <button
            type="button"
            onClick={() => {
              setNotice(null);
              setEditing(true);
            }}
            className="rounded-md border border-current/40 px-3 py-1 text-sm"
          >
            Change
          </button>
        )}
      </div>
      <p className="opacity-80">
        Sleep {formatTimeOfDay(day.bedtime)} to {formatTimeOfDay(day.wakeTime)},{" "}
        {day.timeZone.replaceAll("_", " ")}
      </p>
      {day.pending && (
        <div className="flex flex-col gap-2 rounded-lg border border-current/20 bg-surface px-3 py-2">
          <p className="opacity-90">
            Waiting for {formatInstant(day.pending.effectiveAt, day.timeZone)}: sleep{" "}
            {formatTimeOfDay(day.pending.bedtime)} to {formatTimeOfDay(day.pending.wakeTime)},{" "}
            {day.pending.timeZone.replaceAll("_", " ")}.
          </p>
          {!editing && (
            <button
              type="button"
              onClick={cancelChange}
              disabled={cancelling}
              className="self-start text-xs underline opacity-80 disabled:opacity-40"
            >
              {cancelling ? "Cancelling…" : "Cancel this change"}
            </button>
          )}
        </div>
      )}
      {day.changeLockedUntil && (
        <p className="opacity-70">
          Your new day settings took effect today. You can change them again from{" "}
          {formatInstant(day.changeLockedUntil, day.timeZone)}.
        </p>
      )}
      {notice && <p role="status" className="opacity-80">{notice}</p>}
      {error && <p role="alert" className={alertClass}>{error}</p>}
      {editing && <DaySettingsEditor day={day} onCancel={() => setEditing(false)} onSaved={saved} />}
    </section>
  );
}

function DaySettingsEditor(props: {
  day: DayView;
  onCancel: () => void;
  onSaved: (response: SettingsResponse) => void;
}) {
  const start = props.day.pending ?? props.day;
  const [timeZone, setTimeZone] = useState(start.timeZone);
  const [bedtime, setBedtime] = useState(start.bedtime);
  const [wakeTime, setWakeTime] = useState(start.wakeTime);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setError(null);
    const parsed = daySettingsInput.safeParse({ timeZone, bedtime, wakeTime });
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
    <div className="flex flex-col gap-3 rounded-lg border border-current/30 p-3">
      <p className="opacity-80">
        Changes take effect at your next day change, so today keeps its shape. Until then you can change your mind
        or cancel at no cost.
      </p>
      <div className="flex flex-col gap-1">
        <label htmlFor="settingsTimeZone">Time zone</label>
        <TimeZoneSelect id="settingsTimeZone" value={timeZone} onChange={setTimeZone} />
        <button type="button" onClick={() => setTimeZone(detectTimeZone())} className="self-start text-xs underline opacity-70">
          Use this device&apos;s time zone
        </button>
      </div>
      <div className="flex gap-4">
        <TimeField id="settingsBedtime" label="Bedtime" value={bedtime} onChange={setBedtime} />
        <TimeField id="settingsWakeTime" label="Wake time" value={wakeTime} onChange={setWakeTime} />
      </div>
      <SleepLength bedtime={bedtime} wakeTime={wakeTime} />
      {error && <p role="alert" className={alertClass}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={props.onCancel} className="rounded-md border border-current/40 px-3 py-2">
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="flex-1 rounded-md bg-foreground px-3 py-2 font-semibold text-background disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save for my next day"}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// New-day choice
// ---------------------------------------------------------------------------

function NewDayChoicePanel(props: { choice: NewDayChoiceView; onDone: (sheet: CharacterSheet) => void }) {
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
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError("Couldn't reach the guild hall. Check your connection and try again.");
    }
    setSaving(false);
  }

  return (
    <section aria-labelledby="new-day-title" className="flex flex-col gap-3 rounded-lg border border-accent/40 bg-accent/10 p-3">
      <div className="flex flex-col gap-1">
        <p className="text-xs uppercase tracking-widest opacity-60">{formatGameDate(props.choice.gameDate)}</p>
        <h2 id="new-day-title" className="text-lg font-semibold">A new day dawns</h2>
        <p className="text-sm opacity-80">
          {single
            ? "Your quest is still waiting. Keep it, or swap it for a fresh set of cards. Today is the only time to swap it."
            : "Your quests are still waiting. Keep each one, or swap it for a fresh set of cards. Today is the only time to swap them."}
        </p>
      </div>
      {props.choice.quests.map((q) => (
        <fieldset key={q.id} className="flex flex-col gap-2 rounded-lg border border-current/20 bg-surface p-3">
          <legend className="sr-only">{q.activityName}</legend>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">{q.activityName}</span>
            <span className="shrink-0 text-sm font-semibold text-accent">{q.xpReward} XP</span>
          </div>
          <p className="text-sm opacity-80">
            {formatAmount(q.progress, q.unit)} of {formatAmount(q.targetAmount, q.unit)} so far
          </p>
          <div className="grid grid-cols-2 gap-2">
            <ChoiceButton selected={!swaps.has(q.id)} onClick={() => toggle(q.id, false)} label="Keep" />
            <ChoiceButton selected={swaps.has(q.id)} onClick={() => toggle(q.id, true)} label="Swap" />
          </div>
          {swaps.has(q.id) && q.progress > 0 && (
            <p className="text-xs opacity-70">Swapping lets this quest go, along with its progress.</p>
          )}
        </fieldset>
      ))}
      {error && <p role="alert" className={alertClass}>{error}</p>}
      <button
        type="button"
        onClick={submit}
        disabled={saving}
        className="rounded-lg bg-foreground px-5 py-3 font-semibold text-background disabled:opacity-40"
      >
        {saving ? "Setting out…" : "Begin the day"}
      </button>
    </section>
  );
}

function ChoiceButton(props: { selected: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.selected}
      onClick={props.onClick}
      className={`rounded-md border px-3 py-1.5 text-sm font-semibold ${
        props.selected ? "border-foreground bg-foreground text-background" : "border-current/40"
      }`}
    >
      {props.label}
    </button>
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
    <div className="flex items-center justify-between gap-3 rounded-lg border border-accent/40 bg-accent/10 px-3 py-3">
      <p className="text-sm">{props.text}</p>
      <button
        type="button"
        onClick={props.onClick}
        className="shrink-0 rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background"
      >
        {props.action}
      </button>
    </div>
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
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={xpForNextLevel ?? xpIntoLevel}
        aria-valuenow={xpIntoLevel}
        aria-valuetext={xpOwed > 0 ? `${xpOwed} XP owed before progress resumes` : undefined}
        className="h-3 overflow-hidden rounded-full bg-current/15"
      >
        {xpOwed > 0 ? (
          <div
            className="h-full rounded-full border border-accent"
            style={{
              width: `${owedPercent}%`,
              backgroundImage:
                "repeating-linear-gradient(135deg, var(--accent) 0 4px, transparent 4px 8px)",
              opacity: 0.6,
            }}
          />
        ) : (
          <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
        )}
      </div>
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
  return <p className="text-sm opacity-70">This quest slot is waiting for an offer.</p>;
}

function ActiveQuest({ quest: q }: { quest: ActiveQuestView }) {
  const percent = q.targetAmount > 0 ? Math.min(100, (q.progress / q.targetAmount) * 100) : 0;
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-current/20 bg-surface p-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{q.activityName}</h3>
        <span className="shrink-0 text-sm font-semibold text-accent">{q.xpReward} XP</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${q.activityName} quest progress`}
        aria-valuemin={0}
        aria-valuemax={q.targetAmount}
        aria-valuenow={q.progress}
        className="h-3 overflow-hidden rounded-full bg-current/15"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm">
        {formatAmount(q.progress, q.unit)} of {formatAmount(q.targetAmount, q.unit)} · {q.skillName}
      </p>
      <p className="text-xs opacity-60">Activities logged from now on count toward this quest.</p>
      <p className="text-sm italic opacity-80">
        “{q.mentor.line}” <span className="not-italic opacity-70">— {q.mentor.speaker}</span>
      </p>
    </article>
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
      {error && <p role="alert" className={alertClass}>{error}</p>}
    </div>
  );
}

function QuestCard(props: { card: QuestCardView; busy: string | null; onPick: () => void; onReroll: () => void }) {
  const { card, busy } = props;
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-current/20 bg-surface p-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{card.activityName}</h3>
        <span className="shrink-0 text-sm font-semibold text-accent">{card.xpReward} XP</span>
      </div>
      <p className="text-sm">
        {formatAmount(card.targetAmount, card.unit)} · {card.skillName} ({CATEGORY_LABELS[card.category]})
      </p>
      <p className="text-sm italic opacity-80">
        “{card.mentor.line}” <span className="not-italic opacity-70">— {card.mentor.speaker}</span>
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={props.onReroll}
          disabled={busy !== null || card.rerollsLeft <= 0}
          className="rounded-md border border-current/40 px-3 py-1.5 text-sm disabled:opacity-40"
        >
          {busy === `reroll-${card.position}` ? "Rerolling…" : card.rerollsLeft > 0 ? "Reroll" : "Rerolled"}
        </button>
        <button
          type="button"
          onClick={props.onPick}
          disabled={busy !== null}
          className="flex-1 rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background disabled:opacity-40"
        >
          {busy === `pick-${card.position}` ? "Accepting…" : "Accept quest"}
        </button>
      </div>
    </article>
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
            <span className="shrink-0 opacity-70">+{q.xpReward} XP</span>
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
      <ul className="flex flex-col gap-2">
        {sheet.skillSlots.slots.map((s) => (
          <SkillRow key={s.slotIndex} skill={s} />
        ))}
      </ul>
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
          <div
            key={slotIndex}
            className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-current/30 p-3"
          >
            <span className="text-sm opacity-70">Open skill slot</span>
            <button
              type="button"
              disabled={filling !== null}
              onClick={() => setFilling(slotIndex)}
              className="rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-background disabled:opacity-40"
            >
              Choose a skill
            </button>
          </div>
        ),
      )}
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
    <div className="flex flex-col gap-3 rounded-lg border border-current/30 p-3">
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
      {error && <p role="alert" className={alertClass}>{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={props.onCancel} className="rounded-md border border-current/40 px-3 py-2 text-sm">
          Not now
        </button>
        <button
          type="button"
          onClick={save}
          disabled={!picked || saving}
          className="flex-1 rounded-md bg-foreground px-3 py-2 text-sm font-semibold text-background disabled:opacity-40"
        >
          {saving ? "Saving…" : "Train this skill"}
        </button>
      </div>
    </div>
  );
}

function SkillRow({ skill }: { skill: SkillSlotView }) {
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-current/20 bg-surface p-3 shadow-sm">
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
    </li>
  );
}

// ---------------------------------------------------------------------------
// Achievements
// ---------------------------------------------------------------------------

function AchievementsTab({ sheet }: { sheet: CharacterSheet }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Achievements</h2>
      {sheet.achievements.length === 0 ? (
        <p className="text-sm opacity-70">None yet. Your first completed quest earns one.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {sheet.achievements.map((a) => (
            <li key={a.code} className="text-sm">
              🏆 {a.title}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
