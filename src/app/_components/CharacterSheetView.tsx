"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/categories";
import { formatAmount, formatDate, formatDuration, formatGameDate, formatQuestsCompleted } from "@/lib/format";
import { createQuestHref } from "@/lib/quests";
import type { SleepRating } from "@/lib/sleep";
import { streakLength } from "@/lib/streaks";
import type {
  AchievementProgressKind,
  AchievementsView,
  ApiError,
  AttributeView,
  CharacterResponse,
  CharacterSheet,
  LevelView,
  SkillSlotView,
  StreakView,
  QuestKind,
} from "@/lib/types";
import { Effects } from "./Effects";
import { FinishYesterdayLink } from "./FinishYesterday";
import { IntakeCard } from "./IntakeSettings";
import { MissedDayLink } from "./MissedDayLink";
import { upgradesUnlock } from "./Moments";
import { SheetScreen, type SheetUpdate } from "./SheetScreen";
import { SkillChooser, useSkillCatalog } from "./SkillChooser";
import {
  Button,
  Card,
  ChevronIcon,
  ErrorNotice,
  Eyebrow,
  Panel,
  ProgressBar,
  Tabs,
  Tag,
  buttonClass,
  type TabItem,
} from "./ui";
import { SleepCard } from "./SleepCheckIn";
import { XpReward } from "./XpReward";

// The character sheet, in tabs. Renders what the API returns; it works nothing out.

type TabId = "character" | "skills" | "achievements";

const TABS: readonly TabItem<TabId>[] = [
  { id: "character", label: "Character" },
  { id: "skills", label: "Skills" },
  { id: "achievements", label: "Achievements" },
];

export function CharacterSheetView() {
  return (
    <SheetScreen loading="Unrolling your character sheet…">
      {(sheet, onUpdate) => <SheetTabs sheet={sheet} onUpdate={onUpdate} />}
    </SheetScreen>
  );
}

function SheetTabs({ sheet, onUpdate }: { sheet: CharacterSheet; onUpdate: SheetUpdate }) {
  const [tab, setTab] = useState<TabId>("character");
  const openSkillSlots = sheet.skillSlots.empty.length;

  return (
    <div className="flex flex-col gap-5">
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
        {tab === "character" && <CharacterTab sheet={sheet} goTo={setTab} onUpdate={onUpdate} />}
        {tab === "skills" && <SkillsTab sheet={sheet} onUpdate={onUpdate} />}
        {tab === "achievements" && <AchievementsTab sheet={sheet} />}
      </div>
    </div>
  );
}

function CharacterTab(props: {
  sheet: CharacterSheet;
  goTo: (tab: TabId) => void;
  onUpdate: SheetUpdate;
}) {
  const { sheet, goTo, onUpdate } = props;
  const openSkillSlots = sheet.skillSlots.empty.length;
  const offersWaiting = [...sheet.questSlots, ...sheet.eliteSlots].filter((s) => s.offer && !s.quest).length;
  const upgradeWaiting = [...sheet.questSlots, ...sheet.eliteSlots].some((s) => s.upgrade);
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <Eyebrow>{formatGameDate(sheet.gameDate)}</Eyebrow>
        <div className="flex items-baseline justify-between gap-4">
          <h1 className="break-words text-2xl font-bold">{sheet.name}</h1>
          <p className="shrink-0 text-lg font-semibold">Level {sheet.character.level}</p>
        </div>
        <XpBar progress={sheet.character} label="Character XP" />
        <p className="text-sm opacity-70">
          {sheet.character.totalXp} XP earned in total · {formatQuestsCompleted(sheet.questsCompleted)}
        </p>
        {sheet.nextUnlock && <NextUnlock next={sheet.nextUnlock} />}
      </header>

      <Streaks sheet={sheet} />
      {sheet.sleepCheckIn && <SleepCard checkIn={sheet.sleepCheckIn} onUpdate={onUpdate} />}
      {sheet.effects && <Effects effects={sheet.effects} />}

      {!sheet.intake.complete && <IntakeCard />}

      <EndDay ended={sheet.dayEnded} />
      {sheet.yesterday && <FinishYesterdayLink yesterday={sheet.yesterday} />}
      {sheet.missedDays.length > 0 && <MissedDayLink days={sheet.missedDays} />}

      {upgradeWaiting && (
        <Prompt text="A quest you accepted can become a rarer one. Choose how it begins." action="Answer in the quest log" href="/quests" />
      )}
      {offersWaiting > 0 && (
        <Prompt
          text={offersWaiting === 1 ? "A new quest awaits. Choose your path." : `${offersWaiting} new quests await. Choose your paths.`}
          action="Open the quest log"
          href="/quests"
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

      <Attributes attributes={sheet.attributes} createKinds={sheet.modifyQuests.attributeKinds} />
    </div>
  );
}

/** Every streak the player has: the main one, then Well Rested! and Forged Weekly! once each has begun. */
function Streaks({ sheet }: { sheet: CharacterSheet }) {
  return (
    <Card className="flex flex-col gap-3">
      {[sheet.streak, ...sheet.namedStreaks].map((streak) => (
        <Streak key={streak.name ?? "main"} streak={streak} status={streakStatus(streak, sheet.sleepCheckIn?.rating ?? null)} />
      ))}
    </Card>
  );
}

const STREAK_ICONS: Record<StreakView["unit"], string> = { day: "🔥", night: "🌙", week: "⚒️" };

/** Whether the period under way counts yet, and what would make it. */
function streakStatus({ unit, todayMarked, week }: StreakView, slept: SleepRating | null): string {
  if (week) {
    const soFar = `${week.sessions} of ${week.target} this week`;
    return todayMarked ? `${soFar}. This week counts toward your streak.` : `${soFar}. Each day with 30 minutes at the gym counts.`;
  }
  if (unit === "day") return todayMarked ? "Today counts toward your streak." : "Log any activity today to keep your streak going.";
  if (todayMarked) return "Last night counts toward your streak.";
  return slept === "ROUGH" ? "Rough nights happen. Tonight is another chance." : "A check-in of Decent or better keeps your streak going.";
}

/**
 * One streak: the count, a small Grace icon with the number held, and how the day or week is
 * going. Opening it shows the rest. The count goes up when a day or week is judged.
 */
function Streak({ streak, status }: { streak: StreakView; status: string }) {
  const length = streakLength(streak.count, streak.unit);
  return (
    <details className="flex flex-col gap-2">
      <summary className="cursor-pointer">
        <span className="font-semibold">
          <span aria-hidden="true">{STREAK_ICONS[streak.unit]} </span>
          {streak.name ?? "Streak:"} {length}
        </span>
        <span className="ml-3 text-sm opacity-80" aria-label={`${streak.graceHeld} Ilyra's Grace held`}>
          <span aria-hidden="true">🌅 {streak.graceHeld}</span>
        </span>
        <span className="block text-sm opacity-70">{status}</span>
      </summary>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="opacity-70">Current streak</dt>
        <dd>{length}</dd>
        <dt className="opacity-70">Personal best</dt>
        <dd>{streakLength(streak.best, streak.unit)}</dd>
        <dt className="opacity-70">Ilyra&apos;s Grace held</dt>
        <dd>{streak.graceHeld}</dd>
        <dt className="opacity-70">Next Grace</dt>
        <dd>
          {streak.graceProgress} of {streakLength(streak.graceNeeded, streak.unit)}
        </dd>
      </dl>
      {streak.message && <p className="mt-2 text-sm">{streak.message}</p>}
      <p className="mt-2 text-sm italic opacity-80">
        Ilyra, goddess of the dawn, rewards those who keep showing up. Each Grace you hold covers one missed {streak.unit},
        so your streak lives on.
      </p>
    </details>
  );
}

/**
 * An attribute or a skill that opens to "Create a quest for ..." when tapped, with a choice when
 * a Standard and an Elite slot are both open. With no kind to create (below Level 2, or Camping
 * without an open Elite slot) it's only shown.
 */
function QuestSource(props: {
  source: { kind: "ATTRIBUTE" | "SKILL"; id: string; name: string };
  createKinds: readonly QuestKind[];
  children: ReactNode;
}) {
  const { source, createKinds } = props;
  if (createKinds.length === 0) return <div className="flex flex-col gap-1">{props.children}</div>;
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">{props.children}</div>
        <ChevronIcon className="mt-0.5 size-5 opacity-60 group-open:rotate-180" />
      </summary>
      {createKinds.length === 1 ? (
        <Link href={createQuestHref(source, createKinds[0])} className={buttonClass("primary", "md", "mt-3 block text-center")}>
          {createKinds[0] === "ELITE" ? "Create an Elite quest" : "Create a quest"} for {source.name}
        </Link>
      ) : (
        <div role="group" aria-label={`Create a quest for ${source.name}`} className="mt-3 flex flex-col gap-2">
          <p className="text-sm font-semibold">Create a quest for {source.name}</p>
          <div className="grid grid-cols-2 gap-2">
            {createKinds.map((kind) => (
              <Link key={kind} href={createQuestHref(source, kind)} className={buttonClass("primary", "md", "block text-center")}>
                {kind === "ELITE" ? "Elite quest" : "Standard quest"}
              </Link>
            ))}
          </div>
        </div>
      )}
    </details>
  );
}

/** The six attributes (docs/ATTRIBUTES.md, How Attributes Are Shown). */
function Attributes({ attributes, createKinds }: { attributes: AttributeView[]; createKinds: readonly QuestKind[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">Attributes</h2>
      <ul className="flex flex-col gap-4">
        {attributes.map((a) => (
          <li key={a.code}>
            <QuestSource source={{ kind: "ATTRIBUTE", id: a.code, name: a.name }} createKinds={createKinds}>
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
            </QuestSource>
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

function NextUnlock({ next }: { next: NonNullable<CharacterSheet["nextUnlock"]> }) {
  const parts = [
    next.modifyQuests ? "the power to modify quests" : null,
    next.statusEffects ? "buffs from what you do" : null,
    next.questSlots > 0 ? (next.questSlots === 1 ? "a new quest slot" : `${next.questSlots} new quest slots`) : null,
    next.eliteSlots > 0 ? (next.eliteSlots === 1 ? "an Elite quest slot" : `${next.eliteSlots} Elite quest slots`) : null,
    next.skillSlots > 0 ? (next.skillSlots === 1 ? "a new skill slot" : `${next.skillSlots} new skill slots`) : null,
    next.offerCards !== null ? `${next.offerCards} cards to choose from in every new quest offer` : null,
    upgradesUnlock(next.questUpgrades),
  ].filter(Boolean);
  return (
    <p className="text-sm">
      <span className="font-semibold text-accent">Next unlock:</span> Level {next.level} brings {parts.join(" and ")}.
    </p>
  );
}

function Prompt(props: { text: string; action: string } & ({ href: string } | { onClick: () => void })) {
  return (
    <Panel tone="accent" className="flex items-center justify-between gap-3">
      <p className="text-sm">{props.text}</p>
      {"href" in props ? (
        <Link href={props.href} className={buttonClass("primary", "sm", "shrink-0")}>
          {props.action}
        </Link>
      ) : (
        <Button size="sm" onClick={props.onClick} className="shrink-0">
          {props.action}
        </Button>
      )}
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
// Skills
// ---------------------------------------------------------------------------

function SkillsTab({ sheet, onUpdate }: { sheet: CharacterSheet; onUpdate: SheetUpdate }) {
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
            onFilled={(next, events) => {
              setFilling(null);
              onUpdate(next, events);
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
  onFilled: SheetUpdate;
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
        props.onFilled(body.character, body.events);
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
    <Card as="li">
      <QuestSource source={{ kind: "SKILL", id: skill.skillId, name: skill.name }} createKinds={skill.createKinds}>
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
      </QuestSource>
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
