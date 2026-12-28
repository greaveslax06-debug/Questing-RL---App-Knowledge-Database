"use client";

import { useEffect, useRef, useState } from "react";
import type { AttributeTone } from "@/lib/activityArt";
import { formatList, questKindName, reducedXpLine, withRelated } from "@/lib/format";
import type { CodexEntryView, GameEvent, LevelUnlocksView, RecapView } from "@/lib/types";
import { CodexText } from "./Codex";
import { useGameState } from "./GameState";
import { RecapDetails, recapMoment } from "./Recap";
import { MomentDialog, Panel, type MomentContent } from "./ui";

// Moments: the quest-complete, achievement, level-up and new-skill celebrations, shown one
// at a time from the events an API call returns (M7 of docs/IMPLEMENTATION_SPEC.md). The
// server decides what happened; this only shows it, in the order the server sent it. The
// card itself is the shared MomentDialog.

type Moment = MomentContent & {
  key: string;
  recap?: RecapView;
  /** The Codex's first entry, shown in full under the lines. `after` comes below it. */
  codex?: { entry: CodexEntryView; after: string[] };
};

const CODEX_OPENS = "Loremancer Kren opens the Codex to you: short pages on why all this works.";

/** The titles of the Codex entries that open after the first, which opens the Codex itself. */
const laterPages = (u: LevelUnlocksView) => (u.codex ?? []).filter((entry) => !entry.first).map((entry) => `“${entry.title}”`);

type CharacterUnlock = ({ level: number } & LevelUnlocksView) | null;

function unlockLines(u: LevelUnlocksView): string[] {
  const lines: string[] = [];
  if (u.modifyQuests) {
    lines.push("You can now modify quests. Change any quest card, or create a quest from an attribute or a skill.");
  }
  if (u.statusEffects) {
    lines.push("Status effects awaken. What you do can now earn buffs that boost what you do next, and so can a good night's sleep.");
  }
  if (u.questSlots > 0) {
    lines.push(u.questSlots === 1 ? "A new quest slot opens. Fresh quest cards await." : `${u.questSlots} new quest slots open.`);
  }
  if (u.eliteSlots > 0) {
    lines.push(
      u.eliteSlots === 1
        ? "An Elite quest slot opens. Bigger trials, richer rewards, and 7 days to see each one through."
        : `${u.eliteSlots} Elite quest slots open.`,
    );
  }
  if (u.skillSlots > 0) {
    lines.push(u.skillSlots === 1 ? "A new skill slot opens. Choose a skill to train." : `${u.skillSlots} new skill slots open.`);
  }
  if (u.offerCards !== null) {
    lines.push(`Your choices widen. New quest offers now deal ${u.offerCards} cards.`);
  }
  if (u.dailyFocus) {
    lines.push("Each morning, you can now name up to 3 of your quests as the day's focus.");
  }
  if (u.skillUpkeep) {
    lines.push(
      "Skill upkeep begins. A skill in a slot or an attribute left unused for 14 days slowly fades, never below 75% of its best. Practice counts double until it's back.",
    );
  }
  if (u.questUpgrades === "NEW") {
    lines.push("Quest upgrades begin. A quest you accept as dealt may now offer to become a rarer one, which asks for more and pays more.");
  }
  if (u.questUpgrades === "BETTER") {
    lines.push("Fortune favors you. Rarer quest upgrades now come your way more often.");
  }
  if (u.title === "FIRST") lines.push("The realm gives you a title, for the path you walk most.");
  if (u.title === "HIGHER") lines.push("Your title grows grander.");
  if (u.title === "FINAL") lines.push("Your title reaches its highest form.");
  if (u.avatarLook) lines.push("Your avatar wears a new look, earned on the road.");
  const pages = laterPages(u);
  if (pages.length > 0) {
    lines.push(`${pages.length === 1 ? "A new entry opens" : "New entries open"} in Kren's Codex: ${formatList(pages)}.`);
  }
  if (u.recap) lines.push("The bards have written down your journey so far.");
  return lines;
}

/** What the next unlock line says about quest upgrades. */
export function upgradesUnlock(upgrades: LevelUnlocksView["questUpgrades"]): string | null {
  if (upgrades === null) return null;
  return upgrades === "NEW" ? "quest upgrades" : "better odds of rare quest upgrades";
}

/** What the next unlock line says about titles and recaps. */
export function journeyUnlocks({ title, avatarLook, recap }: LevelUnlocksView): string[] {
  const titles = { FIRST: "your first title", HIGHER: "a grander title", FINAL: "your highest title" };
  return [...(title ? [titles[title]] : []), ...(avatarLook ? ["a new look for your avatar"] : []), ...(recap ? ["a recap of your journey"] : [])];
}

/** What the next unlock line says about the Codex. */
export function codexUnlocks(u: LevelUnlocksView): string[] {
  if (u.codex?.[0]?.first) return ["Loremancer Kren's Codex"];
  return laterPages(u).map((title) => `${title} in Kren's Codex`);
}

function nextUnlockLine(next: CharacterUnlock): string | null {
  if (!next) return null;
  const what = [
    next.modifyQuests ? "the power to modify quests" : null,
    next.statusEffects ? "buffs from what you do" : null,
    next.questSlots > 0 ? (next.questSlots === 1 ? "a quest slot" : `${next.questSlots} quest slots`) : null,
    next.eliteSlots > 0 ? (next.eliteSlots === 1 ? "an Elite quest slot" : `${next.eliteSlots} Elite quest slots`) : null,
    next.skillSlots > 0 ? (next.skillSlots === 1 ? "a skill slot" : `${next.skillSlots} skill slots`) : null,
    next.offerCards !== null ? `${next.offerCards} cards in every new quest offer` : null,
    next.dailyFocus ? "a daily focus for your quests" : null,
    next.skillUpkeep ? "skill upkeep, where unused skills slowly fade" : null,
    upgradesUnlock(next.questUpgrades),
    ...journeyUnlocks(next),
    ...codexUnlocks(next),
  ].flatMap((part) => part ?? []);
  return `Next: Level ${next.level} brings ${formatList(what)}.`;
}

type StreakEvent = Extract<GameEvent, { type: "STREAK_GRACE_USED" | "STREAK_GRACE_EARNED" | "STREAK_BROKEN" }>;

/** Streak news, which belongs to a new day's login. */
export function isStreakEvent(e: GameEvent): e is StreakEvent {
  return e.type === "STREAK_GRACE_USED" || e.type === "STREAK_GRACE_EARNED" || e.type === "STREAK_BROKEN";
}

function heldLine(held: number): string {
  if (held === 0) return "Keep showing up to earn her Grace again.";
  return held === 1 ? "You hold 1 Grace." : `You hold ${held} Grace.`;
}

/** One moment that sums up everything judged together, for every streak (R2.4, R6.5). Always gentle. */
function streakMoment(events: readonly StreakEvent[], key: string): Moment {
  const names = [...new Set(events.map((e) => e.streak.name))];
  const moments = names.map((name) => oneStreakMoment(events.filter((e) => e.streak.name === name), key));
  if (moments.length === 1) return moments[0];
  return {
    key,
    icon: "sunrise",
    eyebrow: "Your streaks",
    title: "A new dawn",
    // A broken streak's message says which one it is. The others are named here.
    lines: names.map((name, i) => {
      const own = events.filter((e) => e.streak.name === name);
      const kinds = new Set(own.map((e) => e.type)).size;
      const said = [moments[i].detail, ...(moments[i].lines ?? []).slice(0, kinds - 1)].filter(Boolean).join(" ");
      return own.some((e) => e.type === "STREAK_BROKEN") ? said : `${name ?? "Streak:"} ${said}`;
    }),
  };
}

const FRESH_START = { day: "Today begins anew", night: "Tonight begins anew", week: "A new week begins" } as const;

function oneStreakMoment(events: readonly StreakEvent[], key: string): Moment {
  const { name, unit } = events[0].streak;
  // Yesterday can be judged after the days before it, so the same news can come twice.
  const used = events.reduce((sum, e) => sum + (e.type === "STREAK_GRACE_USED" ? e.used : 0), 0);
  const earned = events.reduce((sum, e) => sum + (e.type === "STREAK_GRACE_EARNED" ? e.earned : 0), 0);
  const broken = events.findLast((e) => e.type === "STREAK_BROKEN");
  const usedLine =
    used === 0
      ? null
      : used === 1
        ? `Ilyra's Grace covered a missed ${unit}.`
        : `Ilyra's Grace covered ${used} missed ${unit}s.`;

  if (broken) {
    return {
      key,
      icon: "sunrise",
      eyebrow: "A fresh start",
      title: FRESH_START[unit],
      detail: broken.message,
      lines: usedLine ? [usedLine] : [],
    };
  }
  const after = events.findLast((e) => e.type !== "STREAK_BROKEN");
  const lines = after ? [heldLine(after.graceHeld), after.message] : [];
  const earnedLine =
    earned === 0 ? null : earned === 1 ? "Ilyra grants you her Grace." : `Ilyra grants you ${earned} Grace.`;
  if (usedLine) {
    // A used Grace can be re-earned at once; say so after the cover.
    return { key, icon: "sunrise", eyebrow: name ?? "Ilyra's Grace", title: "Your streak lives on", detail: usedLine, lines: earnedLine ? [earnedLine, ...lines] : lines };
  }
  return { key, icon: "sunrise", eyebrow: name ? `${name} Grace earned` : "Grace earned", title: "Ilyra's Grace", detail: earnedLine ?? undefined, lines };
}

const BACKFILL_LINES = 8;

/** Everything a character had already earned as achievements arrived, in one moment (R3.3). */
function backfillMoment(e: Extract<GameEvent, { type: "ACHIEVEMENTS_BACKFILLED" }>, key: string): Moment {
  const count = e.achievements.length;
  const shown = e.achievements.slice(0, BACKFILL_LINES).map((a) => (a.xpReward > 0 ? `${a.title} · +${a.xpReward} XP` : a.title));
  const more = count - shown.length;
  return {
    key,
    icon: "trophy",
    eyebrow: count === 1 ? "Achievement unlocked" : `${count} achievements unlocked`,
    title: "Your deeds are remembered",
    detail: e.xpTotal > 0 ? `For the adventures you've already had. +${e.xpTotal} XP` : "For the adventures you've already had.",
    lines: more > 0 ? [...shown, `…and ${more} more on the Achievements tab.`] : shown,
  };
}

/** Mastery a skill earned out of sight, shown at once with the achievements it brought (Q7). */
function masteryMoment(e: Extract<GameEvent, { type: "MASTERY_REVEALED" }>, key: string): Moment {
  const achievements = e.achievements.map((a) => `Achievement unlocked: ${a.title} · +${a.xpReward} XP`);
  const gained = (xp: number) => `+${xp} mastery XP`;
  if (e.skills.length === 1) {
    const [skill] = e.skills;
    return {
      key,
      icon: "star",
      eyebrow: "Mastery revealed",
      title: `${skill.skillName}, Mastery ${skill.mastery}`,
      detail: !e.returning
        ? "You were training this all along. Everything you've logged for it counts."
        : skill.xpGained > 0
          ? "Back in your hands, and sharper than you left it."
          : "Back in your hands, just as you left it.",
      lines: [
        ...(skill.xpGained > 0 ? [e.returning ? `${gained(skill.xpGained)} while it was away` : gained(skill.xpGained)] : []),
        ...achievements,
      ],
    };
  }
  return {
    key,
    icon: "star",
    eyebrow: "Mastery revealed",
    title: "Your practice was never lost",
    detail: "Everything you logged before these skills had a slot now counts.",
    lines: [
      ...e.skills.map((s) => `${s.skillName}, Mastery ${s.mastery}${s.xpGained > 0 ? ` · ${gained(s.xpGained)}` : ""}`),
      ...achievements,
    ],
  };
}

/** The character's past days, credited to its attributes in one go as they arrived (R5.3). */
function attributesMoment(e: Extract<GameEvent, { type: "ATTRIBUTES_BACKFILLED" }>, key: string): Moment {
  return {
    key,
    icon: "strength",
    eyebrow: "Attributes",
    title: "Your training shows",
    detail: "Everything you've logged so far has built your attributes.",
    lines: e.attributes.map((a) => `${a.name} ${a.level}`),
  };
}

/** An attribute's own icon goes by its name. */
const attributeIcon = (name: string) => name.toLowerCase() as AttributeTone;

const TITLE_LINES = {
  FIRST: "For the path you walk most.",
  HIGHER: "The same path, walked further.",
  NEW: "Your deeds have led you down a new path.",
} as const;

/** The events worth a moment, in the order they arrived. XP and new offers show elsewhere. */
export function momentsFrom(events: readonly GameEvent[], nextUnlock: CharacterUnlock = null): Moment[] {
  // The streak's judged days add up to one moment, where the first of them arrived.
  const streakEvents = events.filter(isStreakEvent);
  return events.flatMap((e, i): Moment[] => {
    const key = `${e.type}-${i}`;
    if (isStreakEvent(e)) return e === streakEvents[0] ? [streakMoment(streakEvents, key)] : [];
    switch (e.type) {
      case "QUEST_COMPLETED":
        return [
          {
            key,
            icon: "swords",
            eyebrow: `${questKindName(e)} complete`,
            title: e.activityName,
            detail: `+${e.xpPaid} XP`,
            lines: [withRelated(e.related), e.reducedPool && reducedXpLine(e.reducedPool, "quest")].flatMap((l) => l ?? []),
          },
        ];
      case "ACHIEVEMENT_UNLOCKED":
        return [
          {
            key,
            icon: "trophy",
            eyebrow: "Achievement unlocked",
            title: e.title,
            detail: e.description,
            // Level achievements give no XP: the level-up is the reward.
            lines: e.xpReward > 0 ? [`+${e.xpReward} XP`] : [],
          },
        ];
      case "STREAK_RESTORED":
        return [
          {
            key,
            icon: "flame",
            eyebrow: e.streak.name ? `${e.streak.name} Streak restored` : "Streak restored",
            title: "Your streak lives on",
            detail: `That ${e.streak.unit} counts after all.`,
            lines: [e.message],
          },
        ];
      case "STREAK_GRACE_RETURNED":
        return [
          {
            key,
            icon: "sunrise",
            eyebrow: e.streak.name ? `${e.streak.name} Grace returned` : "Grace returned",
            title: "Ilyra's Grace",
            detail: `You didn't need it that ${e.streak.unit} after all.`,
            lines: [heldLine(e.graceHeld), e.message],
          },
        ];
      case "ACHIEVEMENTS_BACKFILLED":
        return [backfillMoment(e, key)];
      case "ATTRIBUTES_BACKFILLED":
        return [attributesMoment(e, key)];
      case "MASTERY_REVEALED":
        return [masteryMoment(e, key)];
      case "TITLE_CHANGED":
        return [
          {
            key,
            icon: "medal",
            eyebrow: e.change === "FIRST" ? "Your first title" : "A new title",
            title: e.title,
            detail: TITLE_LINES[e.change],
          },
        ];
      case "RECAP_READY":
        return [{ key, ...recapMoment(e.recap), recap: e.recap }];
      case "ATTRIBUTE_LEVEL_UP":
        return [{ key, icon: attributeIcon(e.name), eyebrow: "Attribute up", title: `${e.name} ${e.to}`, detail: "Your logged training built this." }];
      case "ATTRIBUTE_RESTORED":
        return [{ key, icon: attributeIcon(e.name), eyebrow: "Welcome back", title: `${e.name} is back to\u00a0${e.to}` }];
      case "MASTERY_RESTORED":
        return [{ key, icon: "crown", eyebrow: "Welcome back", title: `${e.skillName} is back to Mastery ${e.to}` }];
      case "LEVEL_UP": {
        const next = nextUnlockLine(nextUnlock);
        const lines = [...unlockLines(e.unlocks), ...(next ? [next] : [])];
        const first = e.unlocks.codex?.find((entry) => entry.first);
        return [
          {
            key,
            icon: "sparkle",
            eyebrow: "Level up!",
            title: `Level ${e.to}`,
            // The Codex comes before everything else the level brings (docs/LEVEL_UNLOCKS.md).
            ...(first ? { lines: [CODEX_OPENS], codex: { entry: first, after: lines } } : { lines }),
            big: true,
          },
        ];
      }
      case "CODEX_OPENED":
        return [
          {
            key,
            icon: "reading",
            eyebrow: "A new power",
            title: "Kren's Codex",
            lines: [CODEX_OPENS],
            codex: {
              entry: e.entry,
              after: [
                e.others === 0
                  ? "Find it on your character sheet."
                  : `${e.others === 1 ? "1 more entry is" : `${e.others} more entries are`} open already. Find the Codex on your character sheet.`,
              ],
            },
          },
        ];
      case "NEW_SKILL":
        return [{ key, icon: "sprout", eyebrow: "New skill", title: e.skillName, detail: "Reached Mastery 1. Your training begins." }];
      case "SKILL_LEVEL_UP":
        return [{ key, icon: "crown", eyebrow: "Mastery up", title: e.skillName, detail: `Reached Mastery ${e.to}.` }];
      default:
        return [];
    }
  });
}

/**
 * Shows the moments in `events` one after another, then calls `onDone`. Renders nothing
 * when there are none.
 */
export function MomentOverlay(props: {
  events: readonly GameEvent[];
  nextUnlock?: CharacterUnlock;
  onDone: () => void;
}) {
  const moments = momentsFrom(props.events, props.nextUnlock ?? null);
  const [index, setIndex] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const moment = moments[index];
  const { onDone } = props;
  const { closeRecap } = useGameState();
  const empty = moments.length === 0;

  useEffect(() => {
    if (empty) onDone();
  }, [empty, onDone]);

  useEffect(() => {
    button.current?.focus();
  }, [index]);

  if (!moment) return null;
  const last = index === moments.length - 1;
  const advance = () => {
    if (moment.recap) closeRecap(moment.recap.level);
    if (last) onDone();
    else setIndex(index + 1);
  };

  return (
    <MomentDialog
      moment={moment}
      momentKey={moment.key}
      counter={moments.length > 1 ? `${index + 1} of ${moments.length}` : undefined}
      actionLabel={last ? "Onward" : "Continue"}
      onAction={advance}
      buttonRef={button}
    >
      {moment.recap && <RecapDetails recap={moment.recap} />}
      {moment.codex && (
        <>
          <Panel className="flex flex-col gap-2 text-left">
            <h3 className="text-lg font-semibold">{moment.codex.entry.title}</h3>
            <CodexText entry={moment.codex.entry} />
          </Panel>
          {moment.codex.after.map((line) => (
            <p key={line} className="text-sm text-quiet">
              {line}
            </p>
          ))}
        </>
      )}
    </MomentDialog>
  );
}
