"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatAmount, formatDuration, formatGameDate, formatList } from "@/lib/format";
import type { SleepRating } from "@/lib/sleep";
import { streakLength } from "@/lib/streaks";
import type { AttributeView, CharacterSheet, QuestKind, StreakView } from "@/lib/types";
import { upkeepLine } from "@/lib/upkeep";
import { CodexLink } from "./Codex";
import { CreateQuestLinks } from "./CreateQuestLinks";
import { Effects } from "./Effects";
import { FINISH_YESTERDAY_HREF } from "./FinishYesterday";
import { IntakeCard } from "./IntakeSettings";
import { codexUnlocks, journeyUnlocks, upgradesUnlock } from "./Moments";
import { missedDayLine } from "./MissedDayLink";
import type { SheetUpdate } from "./SheetScreen";
import { SleepCard } from "./SleepCheckIn";
import { WaitingRow } from "./WaitingRow";
import { useFirstTime } from "./useFirstTime";
import { XpBar } from "./XpBar";
import {
  AttributeBadge,
  AvatarArch,
  Card,
  GameIcon,
  InlineIcon,
  Panel,
  ProgressBar,
  Reason,
  StreakFlame,
  attributeBarTone,
  buttonClass,
  cx,
  toneClass,
  type GameIconName,
} from "./ui";

// The character sheet's first tab (R11.3, round-11-art/screens/character-sheet.jpg): who the
// character is, the avatar between the attributes, what's active, what waits, and the day's end.

export function CharacterTab(props: { sheet: CharacterSheet; onOpenSkills: () => void; onUpdate: SheetUpdate }) {
  const { sheet, onUpdate } = props;
  return (
    <div className="flex flex-col gap-4">
      <Heading sheet={sheet} />
      <AvatarAndAttributes sheet={sheet} />
      {sheet.effects && <Effects effects={sheet.effects} />}
      <Waiting sheet={sheet} onOpenSkills={props.onOpenSkills} onUpdate={onUpdate} />
      {sheet.namedStreaks.length > 0 && (
        <Card className="flex flex-col gap-3">
          {sheet.namedStreaks.map((streak) => (
            <NamedStreak key={streak.name} streak={streak} slept={sheet.sleepCheckIn?.rating ?? null} />
          ))}
        </Card>
      )}
      <EndDay ended={sheet.dayEnded} />
      {sheet.codex && <CodexLink entries={sheet.codex} />}
      <footer className="flex flex-col gap-1 text-center text-sm">
        {sheet.nextUnlock && <NextUnlock next={sheet.nextUnlock} />}
        <p className="text-quiet">
          {formatGameDate(sheet.gameDate)} · {sheet.character.totalXp} XP · {sheet.questsCompleted} {sheet.questsCompleted === 1 ? "quest" : "quests"}
        </p>
      </footer>
    </div>
  );
}

/** How today is going for the main streak. */
function mainStreakStatus({ streak, fire }: CharacterSheet): string {
  if (streak.count > 0) return streak.todayMarked ? "Today counts." : "Log anything today to keep it going.";
  if (fire.stage === null) return "Log anything today to light it.";
  return streak.todayMarked ? "Your fire is lit. Day 1 counts tomorrow." : "Log anything today to keep it burning.";
}

/** The name, level and title, the main streak, and the XP bar. A tap on the streak opens the rest of it. */
function Heading({ sheet }: { sheet: CharacterSheet }) {
  const [open, setOpen] = useState(false);
  const { streak } = sheet;
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-bold phone:text-4xl">{sheet.name}</h1>
          <p className="text-quiet">
            Level {sheet.character.level}
            {sheet.title && ` ${sheet.title}`}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="streak-details"
          onClick={() => setOpen(!open)}
          className="flex min-h-touch shrink-0 items-center gap-2 rounded-md text-right tone-streak"
        >
          <span>
            <span className="block font-display text-2xl font-bold leading-tight text-tone">{streakLength(streak.count, streak.unit)}</span>
            <span className="block text-sm text-quiet underline underline-offset-4">daily streak</span>
          </span>
          <StreakFlame stage={sheet.fire.stage} className="size-12" />
        </button>
      </div>
      {open && (
        <Panel id="streak-details">
          <p className="text-sm">{mainStreakStatus(sheet)}</p>
          <StreakDetails streak={streak} />
        </Panel>
      )}
      <XpBar progress={sheet.character} label="Character XP" />
    </header>
  );
}

/** The avatar in its arch, with three attributes on each side. A tapped one opens under them. */
function AvatarAndAttributes({ sheet }: { sheet: CharacterSheet }) {
  const [openCode, setOpenCode] = useState<string | null>(null);
  const { attributes } = sheet;
  const half = Math.ceil(attributes.length / 2);
  const open = attributes.find((a) => a.code === openCode);
  const side = (list: AttributeView[]) => (
    <ul className="flex min-w-0 flex-1 flex-col justify-between gap-2">
      {list.map((a) => (
        <li key={a.code}>
          <AttributeBox attribute={a} open={a.code === openCode} onTap={() => setOpenCode(a.code === openCode ? null : a.code)} />
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Avatar and attributes" className="flex flex-col gap-3">
      <div className="flex gap-2">
        {side(attributes.slice(0, half))}
        <AvatarArch avatar={sheet.avatar} look={sheet.look} shape="tall" className="w-1/3 phone:w-2/5" />
        {side(attributes.slice(half))}
      </div>
      {open && <AttributeDetails key={open.code} attribute={open} createKinds={sheet.modifyQuests.attributeKinds} />}
    </section>
  );
}

const ATTRIBUTE_DETAILS = "attribute-details";

function AttributeBox({ attribute: a, open, onTap }: { attribute: AttributeView; open: boolean; onTap: () => void }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={ATTRIBUTE_DETAILS}
      onClick={onTap}
      className={cx(
        "flex w-full flex-col gap-1 rounded-lg bg-surface p-2 text-left transition hover:brightness-125",
        open ? "frame-lit" : "frame",
        toneClass(a.code),
      )}
    >
      <span className="text-xs font-semibold text-quiet phone:text-sm">{a.name}</span>
      <span className="flex items-center justify-between">
        <span className="font-display text-2xl font-bold leading-none text-tone phone:text-3xl">{a.level}</span>
        <span className="relative">
          <AttributeBadge attribute={a.code} />
          {/* Fading, or about to: the line in the details says which. */}
          {a.upkeep && (
            <span
              role="img"
              aria-label="Skill upkeep"
              className="absolute -bottom-1 -right-1 rounded-full border border-frame bg-surface p-0.5 text-accent"
            >
              <GameIcon name="leaf" className="size-4" />
            </span>
          )}
        </span>
      </span>
      <ProgressBar
        label={`${a.name} progress`}
        value={a.pointsIntoLevel}
        max={a.pointsForNextLevel ?? a.pointsIntoLevel}
        percent={a.pointsForNextLevel === null ? 100 : (a.pointsIntoLevel / a.pointsForNextLevel) * 100}
        tone={attributeBarTone(a.code)}
        slim
      />
    </button>
  );
}

/** How an attribute is going, and creating a quest for it (docs/ATTRIBUTES.md, How Attributes Are Shown). */
function AttributeDetails({ attribute: a, createKinds }: { attribute: AttributeView; createKinds: readonly QuestKind[] }) {
  const panel = useRef<HTMLDivElement>(null);
  // It opens low on a small screen, so bring it above the tab bar. The braces matter: newer browsers
  // return a promise, which React would take for the effect's clean-up.
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div ref={panel} id={ATTRIBUTE_DETAILS} className="scroll-mb-28">
      <Panel>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="text-xl font-semibold">
            {a.name} {a.level}
          </h2>
          <p className="text-sm text-quiet">
            {a.sessionsToNextLevel === null
              ? "As high as it goes"
              : `${a.name} ${a.level + 1} in about ${formatAmount(a.sessionsToNextLevel, "SESSIONS")}`}
          </p>
        </div>
        {a.upkeep && <p className="mt-1 text-sm">{upkeepLine({ upkeep: a.upkeep, name: a.name, label: a.name, level: a.level })}</p>}
        <p className="mt-1 text-sm text-quiet">{attributeLine(a)}</p>
        <CreateQuestLinks source={{ kind: "ATTRIBUTE", id: a.code, name: a.name }} createKinds={createKinds} />
      </Panel>
    </div>
  );
}

/** What the player did, from real logs. It never says who they are (Describe Actions, Not Personality). */
function attributeLine({ builtBy, recent }: AttributeView): string {
  if (recent.logs === 0) return `Built by ${builtBy}.`;
  const logs = recent.logs === 1 ? "1 log" : `${recent.logs} logs`;
  const time =
    recent.minutes === 0 ? "" : recent.allTimed ? `, ${formatDuration(recent.minutes)}` : `, including ${formatDuration(recent.minutes)}`;
  const gained = recent.upFrom === null ? "" : ` Up from ${recent.upFrom}.`;
  return `${logs} in ${recent.days} days${time}.${gained}`;
}

/** Everything that waits for the player, the day's own things first. */
function Waiting(props: { sheet: CharacterSheet; onOpenSkills: () => void; onUpdate: SheetUpdate }) {
  const { sheet } = props;
  const slots = [...sheet.questSlots, ...sheet.eliteSlots];
  const offers = slots.filter((s) => s.offer && !s.quest).length;
  const openSkillSlots = sheet.skillSlots.empty.length;
  return (
    <>
      {sheet.sleepCheckIn && <SleepCard checkIn={sheet.sleepCheckIn} onUpdate={props.onUpdate} />}
      {sheet.yesterday && (
        <WaitingRow
          icon="reading"
          title="Finish yesterday"
          line="Open until midnight."
          action="Open"
          href={FINISH_YESTERDAY_HREF}
        />
      )}
      {sheet.missedDays.length > 0 && (
        <WaitingRow icon="candle" title="Fill in a missed day" line={missedDayLine(sheet.missedDays)} action="Open" href="/missed-day" />
      )}
      {slots.some((s) => s.upgrade) && (
        <WaitingRow
          icon="star"
          title="A quest can become rarer"
          line="Choose how it begins."
          action="Open"
          href="/quests"
        />
      )}
      {offers > 0 && (
        <WaitingRow
          icon="scroll"
          title={offers === 1 ? "A new quest awaits" : `${offers} new quests await`}
          line={offers === 1 ? "Choose your path." : "Choose your paths."}
          action="Open"
          href="/quests"
        />
      )}
      {openSkillSlots > 0 && (
        <WaitingRow
          icon="crown"
          title={openSkillSlots === 1 ? "An open skill slot" : `${openSkillSlots} open skill slots`}
          line={openSkillSlots === 1 ? "Fill it whenever you're ready." : "Fill them whenever you're ready."}
          action="Open"
          onClick={props.onOpenSkills}
        />
      )}
      {!sheet.intake.complete && <IntakeCard />}
    </>
  );
}

const STREAK_ICONS: Record<StreakView["unit"], GameIconName> = { day: "flame", night: "moon", week: "hammer" };

/** Whether last night counts, and what would make it. */
function nightStatus(todayMarked: boolean, slept: SleepRating | null): string {
  if (todayMarked) return "Last night counts.";
  return slept === "ROUGH" ? "Tonight is another chance." : "Decent or better keeps it going.";
}

/** How the week is going: checked off, or with what counts toward it behind a tap. */
function WeekStatus({ week, done }: { week: NonNullable<StreakView["week"]>; done: boolean }) {
  const soFar = `${week.sessions} of ${week.target} this week`;
  if (!done) {
    return (
      <Reason why="Each day with 30 minutes at the gym counts." className="text-sm text-quiet">
        {soFar}
      </Reason>
    );
  }
  return (
    <p className="text-sm text-quiet">
      <InlineIcon name="check" className="text-good" />
      <span className="sr-only">Done: </span>
      {soFar}
    </p>
  );
}

/**
 * A named streak: the count, the Grace held, and how the night or week is going. Opening it shows
 * the rest. The count goes up when a night or week is judged.
 */
function NamedStreak({ streak, slept }: { streak: StreakView; slept: SleepRating | null }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="cursor-pointer">
          <span className="font-semibold">
            <InlineIcon name={STREAK_ICONS[streak.unit]} className="text-tone tone-streak" />
            {streak.name} {streakLength(streak.count, streak.unit)}
          </span>
          <span className="ml-3 text-sm text-quiet" aria-label={`${streak.graceHeld} Ilyra's Grace held`}>
            <span aria-hidden="true">
              <InlineIcon name="sunrise" className="text-accent" />
              {streak.graceHeld}
            </span>
          </span>
          {!streak.week && <span className="block text-sm text-quiet">{nightStatus(streak.todayMarked, slept)}</span>}
        </summary>
        {/* Only once it's open, because the line about Grace is in full the first time it's seen. */}
        {open && <StreakDetails streak={streak} />}
      </details>
      {/* Outside the row, which a tap already opens. */}
      {streak.week && <WeekStatus week={streak.week} done={streak.todayMarked} />}
    </div>
  );
}

function StreakDetails({ streak }: { streak: StreakView }) {
  const inFull = useFirstTime("grace");
  return (
    <>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-quiet">Current streak</dt>
        <dd>{streakLength(streak.count, streak.unit)}</dd>
        <dt className="text-quiet">Personal best</dt>
        <dd>{streakLength(streak.best, streak.unit)}</dd>
        <dt className="text-quiet">Ilyra&apos;s Grace held</dt>
        <dd>{streak.graceHeld}</dd>
        <dt className="text-quiet">Next Grace</dt>
        <dd>
          {streak.graceProgress} of {streakLength(streak.graceNeeded, streak.unit)}
        </dd>
      </dl>
      {streak.message && <p className="mt-2 text-sm">{streak.message}</p>}
      <p className="mt-2 text-sm italic text-quiet">
        {inFull
          ? `Ilyra, goddess of the dawn, rewards those who keep showing up. Each Grace you hold covers one missed ${streak.unit}, so your streak lives on.`
          : `Each Grace covers one missed ${streak.unit}.`}
      </p>
    </>
  );
}

/** The way into the logout ritual. Ending the day locks nothing, so it stays open afterward. */
function EndDay({ ended }: { ended: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-center">
      <Link href="/end-day" className={buttonClass("secondary", "lg")}>
        <InlineIcon name="moon" />
        End the day
      </Link>
      {ended ? <p className="text-sm text-quiet">Day ended. New logs still count.</p> : <HowTheDayEnds />}
    </div>
  );
}

function HowTheDayEnds() {
  const inFull = useFirstTime("end-day");
  return inFull && <p className="text-sm text-quiet">Add what&apos;s left to tell, then see how your day went.</p>;
}

/** The first thing the next level brings, with the rest behind a tap. */
function NextUnlock({ next }: { next: NonNullable<CharacterSheet["nextUnlock"]> }) {
  const parts = [
    next.modifyQuests ? "the power to modify quests" : null,
    next.statusEffects ? "buffs from what you do" : null,
    next.questSlots > 0 ? (next.questSlots === 1 ? "a new quest slot" : `${next.questSlots} new quest slots`) : null,
    next.eliteSlots > 0 ? (next.eliteSlots === 1 ? "an Elite quest slot" : `${next.eliteSlots} Elite quest slots`) : null,
    next.skillSlots > 0 ? (next.skillSlots === 1 ? "a new skill slot" : `${next.skillSlots} new skill slots`) : null,
    next.offerCards !== null ? `${next.offerCards} cards to choose from in every new quest offer` : null,
    next.dailyFocus ? "a daily focus for your quests" : null,
    next.skillUpkeep ? "skill upkeep, where unused skills slowly fade" : null,
    upgradesUnlock(next.questUpgrades),
    ...journeyUnlocks(next),
    ...codexUnlocks(next),
  ].flatMap((part) => part ?? []);
  return (
    <Reason centered why={`Next unlock: Level ${next.level} brings ${formatList(parts)}.`} className="text-sm">
      <span className="font-semibold text-accent">Level {next.level}:</span> {firstUnlock(next) ?? parts[0]}
    </Reason>
  );
}

/** The first unlock in fewer words, or null when it's short already, such as "a new quest slot". */
function firstUnlock(next: NonNullable<CharacterSheet["nextUnlock"]>): string | null {
  if (next.modifyQuests) return "modify your quests";
  if (next.questSlots + next.eliteSlots + next.skillSlots > 0) return null;
  if (next.offerCards !== null) return `${next.offerCards} cards per offer`;
  if (next.dailyFocus) return "a daily focus";
  if (next.skillUpkeep) return "skill upkeep";
  return null;
}
