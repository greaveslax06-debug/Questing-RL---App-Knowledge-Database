"use client";

import { useState } from "react";
import { CATEGORY_LABELS } from "@/lib/categories";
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
  Button,
  Card,
  ChevronIcon,
  Panel,
  ProgressBar,
  Tabs,
  Tag,
  InlineIcon,
  type TabItem,
  type ProgressTone,
} from "./ui";
import { XpBar } from "./XpBar";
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
      <Tabs
        label="Character sheet"
        items={TABS.map((t) => (t.id === "skills" && openSkillSlots > 0 ? { ...t, badge: "Open skill slots" } : t))}
        selected={tab}
        onSelect={setTab}
      />

      <div role="tabpanel">
        {tab === "character" && <CharacterTab sheet={sheet} onOpenSkills={() => setTab("skills")} onUpdate={onUpdate} />}
        {tab === "skills" && <SkillsTab sheet={sheet} onUpdate={onUpdate} />}
        {tab === "achievements" && <AchievementsTab sheet={sheet} />}
      </div>
    </div>
  );
}

/** An achievement's bar takes the color of what it counts. Quests are gold. */
const ACHIEVEMENT_TONES: Record<AchievementProgressKind, ProgressTone> = {
  level: "xp",
  streak: "streak",
  quests: "gold",
  mastery: "mastery",
};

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
      <h2 className="text-xl font-semibold">
        Skills <span className="font-sans text-sm font-normal text-quiet">({sheet.skillSlots.slots.length} of {sheet.skillSlots.unlocked} slots filled)</span>
      </h2>
      {/* Open slots come first and stand out, so they're the first thing seen. */}
      {sheet.skillSlots.empty.map((slotIndex) =>
        open === slotIndex ? (
          <FillSlot key={slotIndex} slotIndex={slotIndex} {...form} />
        ) : (
          <Panel key={slotIndex} tone="open" className="flex items-center justify-between gap-3">
            <span className="flex flex-col gap-1">
              <span className="flex items-center gap-2">
                <Tag>New</Tag>
                <span className="font-semibold">Open skill slot</span>
              </span>
              <span className="text-xs text-quiet">Ready for a skill you want to master.</span>
            </span>
            <Button size="sm" disabled={open !== null} onClick={() => setOpen(slotIndex)} className="shrink-0">
              Choose a skill
            </Button>
          </Panel>
        ),
      )}
      <ul className="flex flex-col gap-2">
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
  return (
    <Card as="li">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{skill.name}</span>
          <span className="shrink-0 text-sm text-quiet">{skill.unlocked ? `Mastery ${skill.progress.level}` : "Not started"}</span>
        </div>
        <p className="text-xs text-quiet">{CATEGORY_LABELS[skill.category]}</p>
        {skill.unlocked ? (
          <>
            <XpBar progress={skill.progress} label={`${skill.name} mastery XP`} mastery />
            {skill.upkeep && (
              <p className="text-sm">
                {upkeepLine({
                  upkeep: skill.upkeep,
                  name: skill.name,
                  label: "Mastery",
                  level: skill.progress.level,
                  isSleep: skill.name === SLEEP_SKILL,
                })}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs text-quiet">Log any {skill.name} activity to reach Mastery 1.</p>
        )}
          </div>
          <ChevronIcon className="mt-0.5 size-5 text-quiet group-open:rotate-180" />
        </summary>
        <CreateQuestLinks source={{ kind: "SKILL", id: skill.skillId, name: skill.name }} createKinds={skill.createKinds} />
        <div className="mt-3">
          <SwapOption skill={skill} disabled={busy} onSwap={onSwap} />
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
        <h2 className="text-xl font-semibold">Achievements</h2>
        <p className="text-sm text-quiet">
          Your deeds will be recorded here. Complete quests, keep your streak and grow your skills, and the
          achievements you&apos;re working toward will appear.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold">Achievements</h2>
        {hasMore ? (
          <Button variant="link" onClick={() => setShowAll((all) => !all)} className="text-sm" aria-expanded={showAll}>
            {showAll ? "Show fewer" : "See all"}
          </Button>
        ) : null}
      </div>
      <Recaps recaps={sheet.recaps} />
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
      <h3 className="text-lg font-semibold">{title}</h3>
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
    <li className="rounded-lg border border-frame-inner bg-row">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${a.title}: ${valueText}`}
        className="group flex min-h-touch w-full flex-col justify-center gap-2 px-3 py-2 text-left"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-semibold text-quiet">{a.title}</span>
          <span
            className={
              open
                ? "shrink-0 text-xs tabular-nums text-quiet"
                : "invisible shrink-0 text-xs tabular-nums text-quiet group-hover:visible group-focus-visible:visible"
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
          tone={ACHIEVEMENT_TONES[a.progressKind]}
          slim
          muted
        />
      </button>
      {open ? (
        <div className="flex flex-col gap-1 px-3 pb-3 text-sm">
          <p className="text-quiet">{a.description}</p>
          <p className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-quiet">{valueText}</span>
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
      <h3 className="text-lg font-semibold">{props.title}</h3>
      <ul className="flex flex-col gap-2">
        {props.items.map((a) => (
          <Card as="li" key={a.code} padding="sm" className="flex flex-col gap-0.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">
                <InlineIcon name="trophy" className="text-accent" />
                {a.title}
              </span>
              <span className="shrink-0 text-xs text-quiet">{formatDate(a.unlockedAt, props.timeZone)}</span>
            </div>
            <p className="text-sm text-quiet">{a.description}</p>
            {a.xpReward > 0 ? <p className="text-xs font-semibold text-accent">+{a.xpReward} XP</p> : null}
          </Card>
        ))}
      </ul>
    </section>
  );
}
