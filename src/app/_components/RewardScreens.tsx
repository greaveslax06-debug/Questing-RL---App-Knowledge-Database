import type { ReactNode, Ref } from "react";
import { activityIconName } from "@/lib/activityArt";
import type { Avatar, AvatarLook } from "@/lib/avatars";
import { formatClock, formatList, formatPoints, howOften, reducedXp, whatToDo, withRelated } from "@/lib/format";
import { BAR_FILLS_FOR, QUEST_TIMING, barFillsAt, countedSoFar, unlockShowsAt } from "@/lib/rewardTiming";
import type { CodexEntryView, GameEvent, LevelUnlocksView, QuestGainBar } from "@/lib/types";
import { CodexText } from "./Codex";
import { sounds } from "./sounds";
import {
  Appear,
  AttributeBadge,
  HelmetIcon,
  LevelRewardScreen,
  Medallion,
  Panel,
  ProgressBar,
  QuestRewardScreen,
  RarityTag,
  Reason,
  at,
  attributeBarTone,
  toneClass,
  type GameIconName,
  type ProgressTone,
} from "./ui";

// The full screens for a finished quest and a level-up (R11.4 and R13.3 of docs/IMPLEMENTATION_SPEC.md).
// Everything they show comes with the events; Moments.tsx puts them in order. Each plays its own sound.

type EventOf<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;

type ScreenProps = {
  avatar: Avatar | null;
  look: AvatarLook;
  first: boolean;
  onAction: () => void;
  buttonRef: Ref<HTMLButtonElement>;
};

export const CODEX_OPENS = "Loremancer Kren opens the Codex to you: short pages on why all this works.";

const questSound = () => sounds.playEffect("quest-complete");
const levelSound = () => sounds.playEffect("level-up");

// ---------------------------------------------------------------------------
// Quest complete
// ---------------------------------------------------------------------------

export function QuestCompleteScreen({ quest, buffs, ...screen }: ScreenProps & {
  quest: EventOf<"QUEST_COMPLETED">;
  /** The buffs the finishing log started. */
  buffs: readonly EventOf<"BUFF_STARTED">[];
}) {
  const { character, mastery, attribute } = quest.gains;
  const often = howOften(quest);
  const related = withRelated(quest.related);
  const reduced = quest.reducedPool && reducedXp(quest.reducedPool, "quest");
  return (
    <QuestRewardScreen
      {...screen}
      onSound={questSound}
      title={quest.kind === "ELITE" ? "Elite quest complete" : "Quest complete"}
      subtitle={
        <>
          <p className="text-lg font-semibold leading-snug">{[whatToDo(quest), related].filter(Boolean).join(" ")}</p>
          <div className="flex flex-wrap items-baseline justify-center gap-x-3">
            {often && <p className="text-quiet">{often}</p>}
            {quest.rarity !== "COMMON" && <RarityTag rarity={quest.rarity} />}
          </div>
        </>
      }
    >
      <GainRow
        badge={<Medallion icon={HelmetIcon} tone="tone-xp" />}
        name={`Level ${character.level}`}
        detail={
          character.xpOwed > 0
            ? `${character.xpOwed} XP still owed`
            : character.forNext === null
              ? "Max level"
              : `${character.into} / ${character.forNext} XP`
        }
        gain={character}
        tone="xp"
        toneText="tone-xp"
        order={0}
      />
      {mastery && (
        <GainRow
          badge={<Medallion icon={activityIconName(mastery.art) ?? "star"} tone="tone-mastery" />}
          name={mastery.skillName}
          detail={`Mastery ${mastery.level}`}
          gain={mastery}
          tone="mastery"
          toneText="tone-mastery"
          order={1}
        />
      )}
      {attribute && (
        <GainRow
          badge={<AttributeBadge attribute={attribute.code} size="md" />}
          name={`${attribute.name} ${attribute.level}`}
          gain={attribute}
          tone={attributeBarTone(attribute.code)}
          toneText={toneClass(attribute.code)}
          order={2}
        />
      )}
      {(reduced || buffs.length > 0) && (
        <Appear after={QUEST_TIMING.lines} className="flex flex-col gap-1">
          {reduced && (
            <Reason centered why={reduced.why} className="text-sm text-quiet">
              {reduced.line}
            </Reason>
          )}
          {buffs.map((b) => (
            <p key={b.name} className="text-center text-quiet">
              <strong className="font-semibold text-good">{b.name}</strong> {buffLasts(b)}
            </p>
          ))}
        </Appear>
      )}
    </QuestRewardScreen>
  );
}

function buffLasts({ since, endsAt }: EventOf<"BUFF_STARTED">): string {
  if (endsAt === null) return "for the rest of the day";
  if (since !== null && new Date(endsAt) <= new Date()) return `from ${formatClock(since)} to ${formatClock(endsAt)}`;
  return `until ${formatClock(endsAt)}`;
}

/** Counts the number up while its bar fills. It starts when the number appears, so never without motion. */
function countUp(shown: HTMLElement, added: number) {
  const since = performance.now();
  const step = () => {
    if (!shown.isConnected) return;
    const share = (performance.now() - since) / BAR_FILLS_FOR;
    shown.textContent = share < 1 ? `+${countedSoFar(added, share)}` : `+${formatPoints(added)}`;
    if (share < 1) requestAnimationFrame(step);
  };
  step();
}

/** One gain: its icon, what it's called now, how much was added, and its bar filling up. */
function GainRow(props: {
  badge: ReactNode;
  name: string;
  detail?: string;
  gain: QuestGainBar;
  tone: ProgressTone;
  toneText: string;
  /** The bars fill one after another. */
  order: 0 | 1 | 2;
}) {
  const { into, forNext, newInLevel, added } = props.gain;
  const percentOf = (amount: number) => (forNext === null ? 0 : (amount / forNext) * 100);
  return (
    <div className="flex items-center gap-3">
      {props.badge}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="min-w-0 leading-snug">
            <span className="text-lg font-semibold">{props.name}</span>{" "}
            {props.detail && <span className="text-sm text-quiet">{props.detail}</span>}
          </p>
          {added > 0 && (
            <p className={`shrink-0 font-display text-2xl font-bold leading-none text-tone ${props.toneText}`}>
              <span className="sr-only">+{formatPoints(added)}</span>
              <span
                aria-hidden="true"
                className="tabular-nums motion-safe:animate-fade-in-later"
                style={at(barFillsAt(props.order))}
                onAnimationStart={(e) => countUp(e.currentTarget, added)}
              >
                +{formatPoints(added)}
              </span>
            </p>
          )}
        </div>
        <ProgressBar
          label={props.name}
          value={into}
          max={forNext ?? into}
          percent={forNext === null ? 100 : percentOf(into)}
          newPercent={percentOf(newInLevel)}
          tone={props.tone}
          fillsAt={barFillsAt(props.order)}
          tall
        />
        {added === 0 && <p className="text-sm text-quiet">Has done enough for the day</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Level up
// ---------------------------------------------------------------------------

type UnlockRow = { badge: ReactNode; title: string; line: string };

/** One row, with its icon on a badge in one of the theme's tones. */
const row = (icon: GameIconName, tone: string, title: string, line: string): UnlockRow => ({
  badge: <Medallion icon={icon} tone={tone} />,
  title,
  line,
});

/** What the avatar earned, in the art's own words. */
const NEW_LOOKS: Partial<Record<AvatarLook, string>> = {
  10: "First gear",
  20: "Full gear",
  30: "Gilded",
};

/** "Music is what you do most", "Games are what you do most". */
function mostDone(specialization: string): string {
  return `${specialization} ${/(Languages|Games|Sports|Crafts)$/.test(specialization) ? "are" : "is"} what you do most`;
}

function unlockRows(u: LevelUnlocksView, title: EventOf<"TITLE_CHANGED"> | null, look: AvatarLook | null): UnlockRow[] {
  const rows: UnlockRow[] = [];
  if (title) {
    const icon = activityIconName({ activityGroup: "", specialization: title.specialization }) ?? "medal";
    const name = `${title.change === "FIRST" ? "Your first title" : "Your new title"}: ${title.title}`;
    rows.push(row(icon, "tone-dexterity", name, mostDone(title.specialization)));
  }
  if (u.modifyQuests) rows.push(row("hammer", "tone-dexterity", "Shape your quests", "Change a card, or create your own"));
  if (u.statusEffects) rows.push(row("sparkle", "tone-focus", "Buffs awaken", "What you do can boost what's next"));
  if (u.questSlots > 0) {
    rows.push(row("scroll", "tone-endurance", u.questSlots === 1 ? "A new quest slot" : `${u.questSlots} new quest slots`, "Fresh cards await"));
  }
  if (u.eliteSlots > 0) {
    rows.push(
      row("swords", "tone-strength", u.eliteSlots === 1 ? "An Elite quest slot" : `${u.eliteSlots} Elite quest slots`, "Bigger quests, 7 days each"),
    );
  }
  if (u.skillSlots > 0) {
    rows.push(row("star", "tone-mastery", u.skillSlots === 1 ? "A new skill slot" : `${u.skillSlots} new skill slots`, "Choose a skill to train"));
  }
  if (u.dailyFocus) rows.push(row("target", "tone-focus", "Daily focus", "Name up to 3 quests each morning"));
  if (u.offerCards !== null) {
    rows.push(row("scroll", "tone-knowledge", u.offerCards === 4 ? "A fourth card" : "More cards", `New offers deal ${u.offerCards} cards`));
  }
  if (u.skillUpkeep) {
    rows.push(row("hourglass", "tone-knowledge", "Skill upkeep begins", "After 14 unused days, skills and attributes slowly fade"));
  }
  if (u.questUpgrades === "NEW") rows.push(row("scroll", "tone-endurance", "Quest upgrades begin", "Some quests can become rarer"));
  if (u.questUpgrades === "BETTER") rows.push(row("scroll", "tone-endurance", "Better upgrades", "Rarer quests come more often"));
  const newLook = look && NEW_LOOKS[look];
  if (newLook) rows.push(row("crown", "tone-gold", "A new look", newLook));
  const pages = (u.codex ?? []).filter((entry) => !entry.first).map((entry) => entry.title);
  if (pages.length > 0) {
    rows.push(row("reading", "tone-knowledge", pages.length === 1 ? "A new Codex entry" : "New Codex entries", formatList(pages)));
  }
  return rows;
}

export function LevelUpScreen({ levelUp, title, opensRecap, next, ...screen }: ScreenProps & {
  levelUp: EventOf<"LEVEL_UP">;
  /** The title this level brought. */
  title: EventOf<"TITLE_CHANGED"> | null;
  /** The recap comes next. */
  opensRecap: boolean;
  /** What the next level brings, in a line. */
  next: string | null;
}) {
  const { unlocks, tier } = levelUp;
  const codex = unlocks.codex?.find((entry) => entry.first);
  const rows = unlockRows(unlocks, title, unlocks.avatarLook && screen.avatar !== null ? screen.look : null);
  // The Codex comes before everything else the level brings (docs/LEVEL_UNLOCKS.md).
  const lines = [
    codex && <FirstCodexEntry entry={codex} />,
    ...rows.map(({ badge, title: name, line }) => (
      <div key={name} className="flex items-center gap-3">
        {badge}
        <div className="min-w-0 flex-1">
          <p className="text-lg font-semibold leading-snug">{name}</p>
          <p className="leading-snug text-quiet">{line}</p>
        </div>
      </div>
    )),
    next && <p className="text-center text-sm text-quiet">{next}</p>,
  ].filter(Boolean);
  return (
    <LevelRewardScreen
      {...screen}
      onSound={levelSound}
      from={levelUp.from}
      to={levelUp.to}
      tier={tier}
      lookBefore={levelUp.lookBefore}
      actionLabel={opensRecap ? "See your journey so far" : "Continue"}
    >
      {lines.map((line, i) => (
        <Appear key={i} after={unlockShowsAt(i)} className="flex flex-col gap-4">
          {line}
        </Appear>
      ))}
    </LevelRewardScreen>
  );
}

/** The Codex's first entry in full, as it opens. */
function FirstCodexEntry({ entry }: { entry: CodexEntryView }) {
  return (
    <>
      <p>{CODEX_OPENS}</p>
      <CodexPanel entry={entry} />
    </>
  );
}

export function CodexPanel({ entry }: { entry: CodexEntryView }) {
  return (
    <Panel className="flex flex-col gap-2 text-left">
      <h3 className="text-lg font-semibold">{entry.title}</h3>
      <CodexText entry={entry} />
    </Panel>
  );
}
