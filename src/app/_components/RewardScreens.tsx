import type { ReactNode, Ref } from "react";
import { activityIconName } from "@/lib/activityArt";
import type { Avatar, AvatarLook } from "@/lib/avatars";
import { formatClock, formatList, formatPoints, howOften, reducedXp, whatToDo, withRelated } from "@/lib/format";
import type { CodexEntryView, GameEvent, LevelUnlocksView, QuestGainBar } from "@/lib/types";
import { CodexText } from "./Codex";
import {
  AttributeBadge,
  HelmetIcon,
  Medallion,
  Panel,
  ProgressBar,
  RarityTag,
  Reason,
  RewardScreen,
  attributeBarTone,
  toneClass,
  type GameIconName,
  type ProgressTone,
} from "./ui";

// The full screens for a finished quest and a level-up (R11.4 of docs/IMPLEMENTATION_SPEC.md). Everything
// they show comes with the events; Moments.tsx puts them in order.

type EventOf<T extends GameEvent["type"]> = Extract<GameEvent, { type: T }>;

type ScreenProps = {
  momentKey: string;
  avatar: Avatar | null;
  look: AvatarLook;
  onAction: () => void;
  buttonRef: Ref<HTMLButtonElement>;
};

export const CODEX_OPENS = "Loremancer Kren opens the Codex to you: short pages on why all this works.";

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
    <RewardScreen
      {...screen}
      title={quest.kind === "ELITE" ? "Elite quest complete" : "Quest complete"}
      actionLabel="Continue"
      subtitle={
        <>
          <p className="text-lg font-semibold leading-snug">{[whatToDo(quest), related].filter(Boolean).join(" ")}</p>
          {often && <p>{often}</p>}
          {quest.rarity !== "COMMON" && (
            <span className="rounded-md bg-surface px-2">
              <RarityTag rarity={quest.rarity} />
            </span>
          )}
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
        amount={String(character.added)}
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
          amount={String(mastery.added)}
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
          amount={formatPoints(attribute.added)}
          tone={attributeBarTone(attribute.code)}
          toneText={toneClass(attribute.code)}
          order={2}
        />
      )}
      {reduced && (
        <Reason centered why={reduced.why} className="text-sm text-quiet">
          {reduced.line}
        </Reason>
      )}
      {buffs.map((b) => (
        <p key={b.name} className="text-center text-quiet">
          <strong className="font-semibold text-foreground">{b.name}</strong> {buffLasts(b)}
        </p>
      ))}
    </RewardScreen>
  );
}

function buffLasts({ since, endsAt }: EventOf<"BUFF_STARTED">): string {
  if (endsAt === null) return "for the rest of the day";
  if (since !== null && new Date(endsAt) <= new Date()) return `from ${formatClock(since)} to ${formatClock(endsAt)}`;
  return `until ${formatClock(endsAt)}`;
}

/** One gain: its icon, what it's called now, how much was added, and its bar filling up. */
function GainRow(props: {
  badge: ReactNode;
  name: string;
  detail?: string;
  gain: QuestGainBar;
  amount: string;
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
            <p className={`shrink-0 font-display text-2xl font-bold leading-none text-tone ${props.toneText}`}>+{props.amount}</p>
          )}
        </div>
        <ProgressBar
          label={props.name}
          value={into}
          max={forNext ?? into}
          percent={forNext === null ? 100 : percentOf(into)}
          newPercent={percentOf(newInLevel)}
          tone={props.tone}
          order={props.order}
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

const NEW_LOOKS: Partial<Record<AvatarLook, string>> = {
  10: "Your avatar has earned a cloak",
  20: "Steel and a long cape",
  30: "Gold, and a glow",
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
  return (
    <RewardScreen
      {...screen}
      big
      title={`Level ${levelUp.to}`}
      actionLabel={opensRecap ? "See your journey so far" : "Continue"}
      subtitle={<p className="font-display text-3xl font-bold leading-none short:text-2xl">{tier ?? "Level up!"}</p>}
    >
      {/* The Codex comes before everything else the level brings (docs/LEVEL_UNLOCKS.md). */}
      {codex && <FirstCodexEntry entry={codex} />}
      {rows.length > 0 && (
        <ul className="flex flex-col gap-4">
          {rows.map(({ badge, title: name, line }) => (
            <li key={name} className="flex items-center gap-3">
              {badge}
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold leading-snug">{name}</p>
                <p className="leading-snug text-quiet">{line}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {next && <p className="text-center text-sm text-quiet">{next}</p>}
    </RewardScreen>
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
