"use client";

import { useState } from "react";
import Link from "next/link";
import { CATEGORY_LABELS, type Category } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import { SLEEP_SKILL } from "@/lib/sleep";
import { upkeepLine } from "@/lib/upkeep";
import type {
  AchievementProgressKind,
  AchievementsView,
  CharacterSheet,
  SkillSlotView,
} from "@/lib/types";
import { CharacterTab } from "./CharacterTab";
import { CreateQuestLinks } from "./CreateQuestLinks";
import { Recaps } from "./Recap";
import { SheetScreen, type SheetUpdate } from "./SheetScreen";
import { FillSlot, SwapOption, SwapSlot } from "./SkillSlotForm";
import {
  ActivityBadge,
  Button,
  Card,
  ChevronIcon,
  Divider,
  HelmetIcon,
  Medallion,
  Panel,
  ProgressBar,
  TabPanel,
  Tabs,
  attributeBarTone,
  barToneClass,
  buttonClass,
  cx,
  type GameIconName,
  type TabItem,
  type ProgressTone,
} from "./ui";
import { MasteryBar, masteryXpLine } from "./XpBar";
import { XpReward } from "./XpReward";

// The character sheet, under its three headings (R13.1). Renders what the API returns; it works nothing out.

type TabId = "character" | "skills" | "achievements";

const TABS: readonly TabItem<TabId>[] = [
  { id: "character", label: "Character" },
  { id: "skills", label: "Skills" },
  { id: "achievements", label: "Achievements" },
];

const SHEET = "character-sheet";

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
      <Tabs
        group={SHEET}
        label="Character sheet"
        items={TABS.map((t) => (t.id === "skills" && openSkillSlots > 0 ? { ...t, badge: "Open skill slots" } : t))}
        selected={tab}
        onSelect={setTab}
      />

      <TabPanel group={SHEET} selected={tab}>
        {tab === "character" && <CharacterTab sheet={sheet} onOpenSkills={() => setTab("skills")} onUpdate={onUpdate} />}
        {tab === "skills" && <SkillsTab sheet={sheet} onUpdate={onUpdate} />}
        {tab === "achievements" && <AchievementsTab sheet={sheet} />}
      </TabPanel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

function SkillsTab({ sheet, onUpdate }: { sheet: CharacterSheet; onUpdate: SheetUpdate }) {
  /** The slot whose form is open: an empty one being filled, or a filled one being swapped. */
  const [open, setOpen] = useState<number | null>(null);
  const form = {
    skillSlots: sheet.skillSlots,
    onCancel: () => setOpen(null),
    onSaved: (next: CharacterSheet, events: Parameters<SheetUpdate>[1]) => {
      setOpen(null);
      onUpdate(next, events);
    },
  };
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-4xl font-bold text-gold-leaf">Skills</h2>
        <p className="shrink-0 text-quiet">
          {sheet.skillSlots.slots.length} of {sheet.skillSlots.unlocked} slots
        </p>
      </div>
      {/* Open slots come first and stand out, so they're the first thing seen. */}
      {sheet.skillSlots.empty.map((slotIndex) =>
        open === slotIndex ? (
          <FillSlot key={slotIndex} slotIndex={slotIndex} {...form} />
        ) : (
          <Panel key={slotIndex} tone="accent" className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-lg font-semibold">Open skill slot</span>
            <Button variant="secondary" size="sm" disabled={open !== null} onClick={() => setOpen(slotIndex)} className="shrink-0">
              Choose a skill
            </Button>
          </Panel>
        ),
      )}
      <ul className="flex flex-col">
        {sheet.skillSlots.slots.map((s) =>
          open === s.slotIndex ? (
            <li key={s.slotIndex}>
              <SwapSlot skill={s} {...form} />
            </li>
          ) : (
            <SkillRow key={s.slotIndex} skill={s} busy={open !== null} onSwap={() => setOpen(s.slotIndex)} />
          ),
        )}
      </ul>
    </section>
  );
}

function SkillRow({ skill, busy, onSwap }: { skill: SkillSlotView; busy: boolean; onSwap: () => void }) {
  const { unlocked, progress } = skill;
  // Side by side when each is one button.
  const pair = skill.createKinds.length === 1 && skill.nextSwapOn === null;
  return (
    <Card as="li">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3">
          <ActivityBadge art={skill.art} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="min-w-0">
                <span className="text-lg font-semibold leading-snug">{skill.name}</span>{" "}
                <span className="text-sm text-quiet">{CATEGORY_LABELS[skill.category]}</span>
              </p>
              <p className="flex shrink-0 items-baseline gap-1 text-sm text-quiet">
                {unlocked ? (
                  <>
                    Mastery <span className="font-display text-xl font-bold leading-none text-foreground">{progress.level}</span>
                  </>
                ) : (
                  "Not started"
                )}
                <ChevronIcon className="size-4 self-center group-open:rotate-180" />
              </p>
            </div>
            {unlocked ? (
              <MasteryBar progress={progress} label={`${skill.name} mastery XP`} tone={attributeBarTone(skill.art.attribute)} />
            ) : (
              <p className="text-xs text-quiet">Log any {skill.name} activity to reach Mastery 1.</p>
            )}
            {unlocked && skill.upkeep && (
              <p className="text-sm">
                {upkeepLine({
                  upkeep: skill.upkeep,
                  name: skill.name,
                  label: "Mastery",
                  level: progress.level,
                  isSleep: skill.name === SLEEP_SKILL,
                })}
              </p>
            )}
          </div>
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {unlocked && <p className="text-sm text-quiet">{masteryXpLine(progress)}</p>}
          <div className={pair ? "grid grid-cols-2 gap-2" : "flex flex-col gap-3"}>
            <CreateQuestLinks short source={{ kind: "SKILL", id: skill.skillId, name: skill.name }} createKinds={skill.createKinds} />
            <SwapOption skill={skill} disabled={busy} onSwap={onSwap} />
          </div>
        </div>
      </details>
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

  if (inProgress.length === 0 && earned.length === 0 && sheet.recaps.length === 0) {
    return (
      <section className="flex flex-col gap-5">
        <h2 className="text-4xl font-bold text-gold-leaf">Achievements</h2>
        <p className="text-sm text-quiet">
          Your achievements will appear here.
        </p>
        <HallLink />
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-3xl font-bold text-gold-leaf phone:text-4xl">Achievements</h2>
        {hasMore ? (
          <Button variant="link" onClick={() => setShowAll((all) => !all)} className="shrink-0" aria-expanded={showAll}>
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
      <HallLink />
      <Recaps recaps={sheet.recaps} />
    </section>
  );
}

/** The guild hall, open at any time (R13.6). */
function HallLink() {
  return (
    <section className="flex flex-col gap-3">
      <Divider />
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xl font-semibold">The guild hall</h3>
          <p className="text-sm text-quiet">Your newest trophies</p>
        </div>
        <Link href="/hall" className={buttonClass("secondary", "sm")} aria-label="Visit the guild hall">
          Visit
        </Link>
      </div>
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
      <h3 className="text-xl font-semibold">{title}</h3>
      <ul className="flex flex-col">
        {items.map((a) => (
          <StartedAchievement key={a.code} achievement={a} />
        ))}
      </ul>
    </section>
  );
}

type Emblem = { icon: Parameters<typeof Medallion>[0]["icon"]; tone: ProgressTone };

/** What a mastery achievement shows, by its category. */
const CATEGORY_EMBLEMS: Record<Category, Emblem & { icon: GameIconName }> = {
  FITNESS: { icon: "strength", tone: "strength" },
  HEALTH: { icon: "mindfulness", tone: "focus" },
  CAREER: { icon: "career-growth", tone: "charisma" },
  EDUCATION: { icon: "reading", tone: "knowledge" },
  HOBBIES: { icon: "music", tone: "dexterity" },
};

/** An achievement's medallion and bar take the look of what it counts. */
function emblemOf(kind: AchievementProgressKind, category: Category | null): Emblem {
  switch (kind) {
    case "level":
      return { icon: HelmetIcon, tone: "xp" };
    case "streak":
      return { icon: "flame", tone: "streak" };
    case "quests":
      return { icon: "scroll", tone: "quest" };
    case "mastery":
      return category ? CATEGORY_EMBLEMS[category] : { icon: "crown", tone: "mastery" };
  }
}

/** A started achievement: an unlit medallion, its title and a muted bar; a tap shows the rest. */
function StartedAchievement({ achievement: a }: { achievement: AchievementsView["inProgress"][number] }) {
  const [open, setOpen] = useState(false);
  const valueText = achievementValueText(a.progressKind, a.current, a.target);
  const { icon, tone } = emblemOf(a.progressKind, a.category);
  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${a.title}: ${valueText}`}
        className="group flex min-h-touch w-full items-center gap-3 py-2 text-left"
      >
        <Medallion icon={icon} tone={barToneClass(tone)} unlit />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-lg font-semibold leading-snug text-quiet">{a.title}</span>
            <span
              className={cx(
                "shrink-0 text-sm tabular-nums text-quiet",
                !open && "invisible group-hover:visible group-focus-visible:visible",
              )}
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
            tone={tone}
            slim
            muted
          />
        </span>
      </button>
      {open ? (
        <div className="flex flex-col gap-1 pb-3 pl-14 text-sm">
          <p className="text-quiet">{a.description}</p>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-quiet">{valueText}</span>
            {a.xpReward > 0 ? <XpReward xp={a.xpReward} /> : null}
          </p>
        </div>
      ) : null}
    </li>
  );
}

/** Each earned achievement carries a red wax seal. */
function EarnedAchievements(props: { title: string; items: AchievementsView["earned"]; timeZone: string }) {
  if (props.items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xl font-semibold">{props.title}</h3>
      <ul className="flex flex-col gap-3">
        {props.items.map((a) => (
          <li key={a.code} className="flex items-center gap-3">
            <span role="img" aria-label="Earned" className="size-12 shrink-0 wax-seal" />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-lg font-semibold leading-snug">{a.title}</span>
                <span className="shrink-0 text-sm text-quiet">{formatDate(a.unlockedAt, props.timeZone)}</span>
              </p>
              <p className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-sm text-quiet">{a.description}</span>
                {a.xpReward > 0 ? <span className="shrink-0 text-sm font-semibold text-xp">+{a.xpReward} XP</span> : null}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
