"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ActivityArt } from "@/lib/activityArt";
import {
  formatAmount,
  formatCounter,
  formatFraction,
  formatGameDate,
  formatProgress,
  formatQuestsCompleted,
  formatWeekday,
  howOften,
  whatToDo,
  withRelated,
} from "@/lib/format";
import { createQuestHref } from "@/lib/quests";
import { turnInHref } from "@/lib/turnIn";
import type {
  ActiveEliteQuestView,
  ActiveQuestView,
  ApiError,
  CharacterResponse,
  CharacterSheet,
  CompletedQuestView,
  CreatedOfferView,
  EliteObjectiveView,
  EliteSlotView,
  QuestKind,
  QuestOfferView,
  QuestRarity,
  QuestSlotView,
} from "@/lib/types";
import { COULD_NOT_REACH, MentorLine, OfferCards } from "./OfferCards";
import { FocusGroup } from "./DailyFocus";

import { SheetScreen } from "./SheetScreen";
import { UpgradeQuestion } from "./UpgradeQuestion";
import { QuestGroup } from "./QuestGroup";
import {
  Button,
  ErrorNotice,
  Eyebrow,
  Notice,
  Panel,
  ParchmentSheet,
  PlusIcon,
  ProgressBar,
  RARITY_TEXT,
  RarityTag,
  Reason,
  SafetyNote,
  ActivityBadge,
  ActivityIcon,
  InlineIcon,
  buttonClass,
  cx,
} from "./ui";

// The quest log: a list with a row for each quest slot (the day's focus, then the Elite slots, then
// the Standard ones) and the completed quests, and under it the chosen row's quest on parchment,
// or its cards to choose from. Renders what the API returns; it works nothing out.

/** Next.js keeps a visited page's state, so the key starts each new visit fresh. */
export function QuestLogScreen() {
  return <QuestLogVisit key={useRouter().bfcacheId} />;
}

function QuestLogVisit() {
  return (
    <SheetScreen loading="Unrolling your quest log…" questGuide eliteGuide>
      {(sheet, onUpdate, reload, settled) => (
        <QuestLog sheet={sheet} onUpdate={onUpdate} reload={reload} settled={settled} />
      )}
    </SheetScreen>
  );
}

/** A quest slot of either kind. Its key says which row is chosen. */
type LogSlot =
  | ({ kind: "STANDARD"; key: string } & QuestSlotView)
  | ({ kind: "ELITE"; key: string } & EliteSlotView);

const slotKey = (kind: QuestKind, slotIndex: number) => `${kind}-${slotIndex}`;

function QuestLog(props: {
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
  reload: () => void;
  /** No question or moment is up. */
  settled: boolean;
}) {
  const { sheet, onUpdate } = props;
  /** The row the player tapped. Until then, the first quest is open. */
  const [chosen, setChosen] = useState<string | null>(null);
  /** The slot whose quest was accepted last on this visit. */
  const [accepted, setAccepted] = useState<string | null>(null);
  /** Counts the times the details should come into view: a tapped row, a quest accepted or let go. */
  const [shown, setShown] = useState(0);

  const elite: LogSlot[] = sheet.eliteSlots.map((s) => ({ kind: "ELITE", key: slotKey("ELITE", s.slotIndex), ...s }));
  const standard: LogSlot[] = sheet.questSlots.map((s) => ({ kind: "STANDARD", key: slotKey("STANDARD", s.slotIndex), ...s }));
  const slots = [...elite, ...standard];

  // An accepted quest that rolled an upgrade. It starts once the player has answered.
  const waiting = [...standard, ...elite].find((s) => s.upgrade);
  const isAsking = waiting !== undefined;

  const inFocus = (s: LogSlot) => s.quest !== null && sheet.focus?.active.includes(s.quest.id) === true;
  const focusSlots = slots.filter(inFocus);
  const inOrder = [...focusSlots, ...slots.filter((s) => !inFocus(s))];
  const open = inOrder.find((s) => s.key === chosen) ?? inOrder.find((s) => s.quest) ?? inOrder.at(0);
  const active = slots.filter((s) => s.quest || s.upgrade).length;

  // Brings the details into view once any question about them is answered.
  useEffect(() => {
    if (shown === 0 || isAsking) return;
    const heading = document.getElementById(DETAILS_HEADING);
    heading?.focus({ preventScroll: true });
    // What's already on screen stays where it is, so the list doesn't jump.
    const details = document.getElementById(DETAILS);
    if (details && details.getBoundingClientRect().top > window.innerHeight / 2) {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      details.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    }
  }, [shown, isAsking]);

  function show(key: string) {
    setChosen(key);
    setShown((n) => n + 1);
  }
  const row = (slot: LogSlot) => (
    <SlotRow
      key={slot.key}
      slot={slot}
      created={createdFor(sheet, slot.kind, slot.slotIndex).length > 0}
      selected={slot.key === open?.key}
      onSelect={() => {
        setAccepted(null);
        show(slot.key);
      }}
    />
  );
  const rest = (group: LogSlot[]) => group.filter((s) => !inFocus(s));

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-4xl font-bold">Quest log</h1>
          <p className="shrink-0 text-lg font-semibold text-quiet">
            <span aria-hidden="true">{formatFraction(active, slots.length)}</span>
            <span className="sr-only">
              {active} of {slots.length} quest slots in use
            </span>
          </p>
        </div>
        <p className="text-sm text-quiet">{formatQuestsCompleted(sheet.questsCompleted)}</p>
      </header>

      {/* It waits for the morning's questions and news. */}
      {waiting?.upgrade && props.settled && (
        <UpgradeQuestion
          key={waiting.upgrade.questId}
          offer={waiting.upgrade}
          onUpdate={onUpdate}
          onAnswered={() => {
            setAccepted(waiting.key);
            show(waiting.key);
          }}
          onGone={props.reload}
        />
      )}

      {sheet.freshQuestsDue && <FreshQuestsPanel gameDate={sheet.gameDate} onUpdate={onUpdate} onGone={props.reload} />}

      <Panel as="section" aria-label="Your quests" padding="sm" className="flex flex-col gap-2">
        {sheet.focus && (
          <FocusGroup sheet={sheet} focus={sheet.focus} onUpdate={onUpdate} onGone={props.reload}>
            {focusSlots.map(row)}
          </FocusGroup>
        )}
        {rest(elite).length > 0 && <QuestGroup title="Elite">{rest(elite).map(row)}</QuestGroup>}
        {rest(standard).length > 0 && <QuestGroup title="Standard">{rest(standard).map(row)}</QuestGroup>}
        <CompletedQuests quests={sheet.completedQuests} total={sheet.questsCompleted} />
      </Panel>

      {open && (
        <div id={DETAILS} className="scroll-mt-4">
          <SlotDetails
            slot={open}
            sheet={sheet}
            justAccepted={accepted === open.key}
            onUpdate={onUpdate}
            onAccepted={() => {
              setAccepted(open.key);
              show(open.key);
            }}
            onLetGo={() => {
              setAccepted(null);
              show(open.key);
            }}
            onGone={props.reload}
          />
        </div>
      )}
    </div>
  );
}

const DETAILS = "quest-details";
const DETAILS_HEADING = "quest-details-title";

/** One line of the log: a quest and how far along it is, or what an open slot is waiting for. */
function SlotRow(props: { slot: LogSlot; created: boolean; selected: boolean; onSelect: () => void }) {
  const { name, art, rarity, value, note } = describe(props.slot, props.created);
  return (
    <li>
      <button
        type="button"
        aria-pressed={props.selected}
        aria-controls={DETAILS}
        onClick={props.onSelect}
        className={cx(
          "flex min-h-touch w-full items-center justify-between gap-3 rounded-md border-2 px-3 py-2 text-left transition hover:brightness-125",
          props.selected ? "border-accent chosen" : "border-transparent bg-row",
        )}
      >
        {art ? <ActivityIcon art={art} /> : <PlusIcon className="size-6 text-quiet" />}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={cx(
                "min-w-0 text-lg font-medium leading-snug",
                rarity === null ? "text-quiet" : rarity !== "COMMON" && RARITY_TEXT[rarity],
              )}
            >
              {name}
            </span>
            {rarity !== null && rarity !== "COMMON" && <RarityTag rarity={rarity} />}
          </span>
          {note && <span className="text-sm text-quiet">{note}</span>}
        </span>
        {value && <span className="shrink-0 font-medium tabular-nums text-quiet">{value}</span>}
      </button>
    </li>
  );
}

/** What a slot's row says. Without a rarity, no quest is in it. */
function describe(
  slot: LogSlot,
  created: boolean,
): { name: string; art?: ActivityArt; rarity: QuestRarity | null; value?: string; note?: string } {
  if (slot.upgrade) {
    const { activityName, art } = slot.upgrade.picked.asks[0];
    return { name: activityName, art, rarity: "COMMON", note: "Begins once you've answered its upgrade" };
  }
  if (slot.kind === "ELITE" && slot.quest) {
    const { objectives, rarity, waitsFor, daysLeft } = slot.quest;
    const [main] = objectives;
    const single = objectives.length === 1;
    return {
      name: main.activityName,
      art: main.art,
      rarity,
      value: single
        ? formatCounter(main.progress, main.needed, main.sessions === null ? main.unit : "SESSIONS")
        : formatFraction(objectives.filter((o) => o.done).length, objectives.length),
      note: [single ? null : `${objectives.length} parts`, waitsFor ? "Time's up" : daysLeftLine(daysLeft)].filter(Boolean).join(" · "),
    };
  }
  if (slot.kind === "STANDARD" && slot.quest) {
    const q = slot.quest;
    return {
      name: q.activityName,
      art: q.art,
      rarity: q.rarity,
      value: formatCounter(q.progress, q.targetAmount, q.unit),
      note: q.stale ? "Still on your path?" : undefined,
    };
  }
  if (slot.offer || created) return { name: slot.kind === "ELITE" ? "Choose an Elite quest" : "Choose a new quest", rarity: null };
  if (slot.kind === "ELITE" && slot.nextCardsOn) {
    return { name: "Rest after your trial", rarity: null, note: `New cards on ${formatGameDate(slot.nextCardsOn)}` };
  }
  return { name: "Resting quest slot", rarity: null };
}

/** "Want fresh quests for today?", once per game day. Everything else works while it waits. */
function FreshQuestsPanel(props: {
  gameDate: string;
  onUpdate: (sheet: CharacterSheet) => void;
  /** The question isn't waiting any more: it was answered elsewhere. */
  onGone: () => void;
}) {
  const [saving, setSaving] = useState<"YES" | "NO" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function answer(choice: "YES" | "NO") {
    setSaving(choice);
    setError(null);
    try {
      const res = await fetch("/api/quests/fresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: choice }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character);
        return;
      }
      if (body && "error" in body && body.error.code === "NO_QUESTION_WAITING") {
        props.onGone();
        return;
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError(COULD_NOT_REACH);
    }
    setSaving(null);
  }

  return (
    <Panel as="section" tone="accent" padding="lg" aria-labelledby="fresh-quests-title" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Eyebrow>{formatGameDate(props.gameDate)}</Eyebrow>
        <h2 id="fresh-quests-title" className="text-xl font-semibold">
          Want fresh quests for today?
        </h2>
        <Reason
          why="Some of your cards are from an earlier day. Trade them for new ones, or keep them."
          className="text-sm text-quiet"
        >
          Quests you&apos;ve accepted stay either way.
        </Reason>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={() => answer("YES")} disabled={saving !== null}>
          {saving === "YES" ? "Dealing…" : "Yes, new cards"}
        </Button>
        <Button variant="secondary" onClick={() => answer("NO")} disabled={saving !== null}>
          {saving === "NO" ? "Keeping…" : "No, keep these"}
        </Button>
      </div>
      <ErrorNotice>{error}</ErrorNotice>
    </Panel>
  );
}

/** The cards made with Create a quest that would fill a slot. */
function createdFor(sheet: CharacterSheet, kind: QuestKind, slotIndex: number): CreatedOfferView[] {
  return sheet.createdOffers.filter((o) => o.kind === kind && o.slotIndex === slotIndex);
}

/** Behind the question about an upgrade: the slot is taken, and its quest starts with the answer. */
function WaitingQuest({ name }: { name: string }) {
  return (
    <ParchmentSheet aria-labelledby={DETAILS_HEADING} className="flex flex-col gap-1">
      <h2 id={DETAILS_HEADING} tabIndex={-1} className="text-2xl font-bold outline-none">
        {name}
      </h2>
      <p>Waiting for your answer.</p>
    </ParchmentSheet>
  );
}

/** Under the list, what the chosen row is about: its quest, its cards, or why it has none. */
function SlotDetails(props: {
  slot: LogSlot;
  sheet: CharacterSheet;
  justAccepted: boolean;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
  /** Its quest was dropped or swapped, and the slot is open again. */
  onLetGo: () => void;
  /** The quest or its question changed elsewhere: load the sheet again. */
  onGone: () => void;
}) {
  const { slot, sheet, justAccepted, onUpdate, onLetGo, onGone } = props;
  const created = createdFor(sheet, slot.kind, slot.slotIndex);
  if (slot.upgrade) return <WaitingQuest name={slot.upgrade.picked.asks[0].activityName} />;
  const actions = { justAccepted, onUpdate, onLetGo, onGone };
  if (slot.kind === "ELITE" && slot.quest) return <ActiveEliteQuest key={slot.quest.id} quest={slot.quest} {...actions} />;
  if (slot.kind === "STANDARD" && slot.quest) return <ActiveQuest key={slot.quest.id} quest={slot.quest} {...actions} />;
  if (slot.offer) {
    return (
      <QuestOffer
        key={slot.offer.id}
        offer={slot.offer}
        created={created}
        sheet={sheet}
        onUpdate={onUpdate}
        onAccepted={props.onAccepted}
      />
    );
  }
  const nextCardsOn = slot.kind === "ELITE" ? slot.nextCardsOn : null;
  return (
    <Panel as="section" aria-labelledby={DETAILS_HEADING} className="flex flex-col gap-1">
      <h2 id={DETAILS_HEADING} tabIndex={-1} className="text-2xl font-bold outline-none">
        {nextCardsOn ? "Rest after your trial" : "Resting quest slot"}
      </h2>
      {nextCardsOn ? (
        <p className="text-quiet">New Elite cards on {formatGameDate(nextCardsOn)}.</p>
      ) : slot.kind === "ELITE" ? (
        <Reason why="New ones arrive as your other quests move on." className="text-quiet">
          No Elite quests right now.
        </Reason>
      ) : (
        <Reason why="You've done so much today that no new quests are left to offer." className="text-quiet">
          That&apos;s all for today. New quests tomorrow.
        </Reason>
      )}
      <CreatedOffers offers={created} />
    </Panel>
  );
}

/** An open slot: its Random cards, and links to any made with Create a quest. */
function QuestOffer(props: {
  offer: QuestOfferView;
  created: CreatedOfferView[];
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  return (
    <section aria-labelledby={DETAILS_HEADING} className="flex flex-col gap-2">
      <h2 id={DETAILS_HEADING} tabIndex={-1} className="text-2xl font-bold outline-none">
        {props.offer.kind === "ELITE" ? "Choose your Elite quest" : "Choose your quest"}
      </h2>
      <CreatedOffers offers={props.created} />
      <OfferCards offer={props.offer} sheet={props.sheet} onUpdate={props.onUpdate} onAccepted={props.onAccepted} />
    </section>
  );
}

/** The way back to cards from an attribute or a skill, which stay until they're used or replaced. */
function CreatedOffers({ offers }: { offers: CreatedOfferView[] }) {
  if (offers.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p className="text-quiet">Also dealt for you:</p>
      {offers.map((o) => (
        <Link key={o.id} href={createQuestHref(o.source, o.kind)} className={buttonClass("secondary", "sm")}>
          {o.source.name} cards
        </Link>
      ))}
    </div>
  );
}

type QuestActionProps = {
  onUpdate: (sheet: CharacterSheet) => void;
  /** The quest was let go, and its slot is open again. */
  onLetGo: () => void;
  onGone: () => void;
};

/** Drops, keeps or swaps an active quest. */
function useQuestActions(questId: string, props: QuestActionProps) {
  const [saving, setSaving] = useState<"DROP" | "KEEP" | "SWAP" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(action: "DROP" | "KEEP" | "SWAP") {
    setSaving(action);
    setError(null);
    try {
      const res = await fetch(`/api/quests/${questId}/${action === "DROP" ? "drop" : "stale"}`, {
        method: "POST",
        ...(action !== "DROP" && {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer: action }),
        }),
      });
      const body = (await res.json().catch(() => null)) as CharacterResponse | ApiError | null;
      if (res.ok && body && "character" in body) {
        props.onUpdate(body.character);
        if (action !== "KEEP") props.onLetGo();
        setSaving(null);
        return;
      }
      if (body && "error" in body && ["QUEST_NOT_FOUND", "NO_QUESTION_WAITING"].includes(body.error.code)) {
        props.onGone();
      }
      setError(body && "error" in body ? body.error.message : "That didn't save. Try again.");
    } catch {
      setError(COULD_NOT_REACH);
    }
    setSaving(null);
  }
  return { saving, error, send };
}

/** "Drop quest", which asks before it lets the quest go. */
function DropQuest(props: { name: string; hasProgress: boolean; dropping: boolean; disabled: boolean; onDrop: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button
        variant="quietLink"
        className="self-center text-sm"
        aria-label={`Drop ${props.name}`}
        onClick={() => setAsking(true)}
      >
        Drop quest
      </Button>
    );
  }
  return (
    <LetGoQuestion
      title="Drop this quest?"
      text={
        props.hasProgress
          ? "Its progress goes with it, and you'll be dealt new cards. What you've logged and earned stays yours."
          : "You'll be dealt new cards in its place."
      }
      keep={{ label: "Keep it", onClick: () => setAsking(false) }}
      letGo={{ label: props.dropping ? "Dealing…" : "Drop it", onClick: props.onDrop }}
      disabled={props.disabled}
    />
  );
}

/** The head of an active quest: its activity's icon, what to do, and its skill. */
function QuestHeading({ art, title, note }: { art: ActivityArt; title: string; note: string }) {
  return (
    <div className="flex items-center gap-3">
      <ActivityBadge art={art} />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={DETAILS_HEADING} tabIndex={-1} className="text-2xl font-bold leading-tight outline-none">
          {title}
        </h2>
        <p className="text-sm text-quiet">{note}</p>
      </div>
    </div>
  );
}

/** The foot of a quest: what it pays, and beside it the way to turn it in. */
function Reward({ xp, children }: { xp: number; children?: ReactNode }) {
  return (
    <div className="mt-2 flex items-end justify-between gap-4">
      <p className="flex shrink-0 flex-col leading-none">
        <span className="font-medium">Reward</span>
        <span className="font-display text-3xl font-bold text-xp">{xp} XP</span>
      </p>
      {children}
    </div>
  );
}

function TurnIn({ activityCode, activityName, remaining }: { activityCode: string; activityName: string; remaining: number }) {
  return (
    <Link
      href={turnInHref(activityCode, remaining)}
      aria-label={`Turn in ${activityName}`}
      className={buttonClass("primary", "lg", "min-w-0 flex-1 text-center")}
    >
      Turn in
    </Link>
  );
}

type DetailsProps = QuestActionProps & { justAccepted: boolean };

/**
 * An Elite quest under way: the days left, then each thing it asks for with its own bar and Turn
 * in button.
 */
function ActiveEliteQuest(props: DetailsProps & { quest: ActiveEliteQuestView }) {
  const { quest: q } = props;
  const { saving, error, send } = useQuestActions(q.id, props);
  const [main] = q.objectives;
  const several = q.objectives.length > 1;
  const turnInMain = !several && !main.done && q.waitsFor === null;
  const next = q.objectives.find((o) => !o.done) ?? main;
  return (
    <ParchmentSheet aria-labelledby={DETAILS_HEADING} className="flex flex-col gap-3">
      {props.justAccepted && (
        <Notice role="status">Elite quest accepted. Logs count from now on.</Notice>
      )}
      <QuestHeading
        art={main.art}
        title={several ? main.activityName : whatToDo({ ...main, targetAmount: main.amount })}
        note={`${main.skillName} · ${q.waitsFor ? "ran" : "runs"} through ${formatGameDate(q.endsOn)}`}
      />
      <MentorLine mentor={q.mentor} />
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">{q.waitsFor ? "Time's up" : daysLeftLine(q.daysLeft)}</p>
        <RarityTag rarity={q.rarity} />
      </div>
      {q.objectives.map((o) => (
        <EliteObjective key={o.id} objective={o} named={several} open={q.waitsFor === null} />
      ))}
      {q.waitsFor && (
        <div className="flex flex-col gap-2">
          <Reason why="It can still complete this quest. What you do today can't.">
            Did more on {formatWeekday(q.waitsFor.gameDate)}? Add it before midnight.
          </Reason>
          <Link
            href={turnInHref(next.activityCode, next.remaining, q.waitsFor.dayId)}
            className={buttonClass("primary", "md", "w-full text-center")}
          >
            Log for {formatWeekday(q.waitsFor.gameDate)}
          </Link>
        </div>
      )}
      <Reward xp={q.xpReward}>{turnInMain && <TurnIn {...main} />}</Reward>
      <DropQuest
        name={main.activityName}
        hasProgress={q.objectives.some((o) => o.progress > 0 || (o.today !== null && o.today.amount > 0))}
        dropping={saving === "DROP"}
        disabled={saving !== null}
        onDrop={() => send("DROP")}
      />
      <ErrorNotice>{error}</ErrorNotice>
    </ParchmentSheet>
  );
}

function daysLeftLine(daysLeft: number): string {
  return daysLeft === 0 ? "Last day" : `${formatAmount(daysLeft, "DAYS")} left`;
}

/**
 * One thing an Elite quest asks for: what it takes, how far it is and, until it's done, Turn in.
 * `named` when there are several, each with its own Turn in. `open` until the quest's time is up.
 */
function EliteObjective(props: { objective: EliteObjectiveView; named: boolean; open: boolean }) {
  const { objective: o, named, open } = props;
  const progress = formatProgress(o.progress, o.needed, o.sessions === null ? o.unit : "SESSIONS");
  return (
    <div className={cx("flex flex-col gap-2", named && "border-t border-frame-inner pt-3")}>
      {named && (
        <h3 className="text-lg font-semibold">
          {o.done && <InlineIcon name="check" className="text-good" />}
          {whatToDo({ ...o, targetAmount: o.amount })}
        </h3>
      )}
      <p className="text-sm">{howOften({ kind: "ELITE", sessions: o.sessions })}</p>
      <div className="flex flex-col gap-1">
        <ProgressBar
          label={`${o.activityName} quest progress`}
          value={o.progress}
          max={o.needed}
          percent={(o.progress / o.needed) * 100}
          valueText={progress}
        />
        <p className="text-sm font-semibold tabular-nums">{progress}</p>
        {open && !o.done && o.today?.sessionDone && (
          <Reason why="Each day counts once, so the next one waits for tomorrow." className="text-sm text-quiet">
            Today&apos;s session is done.
          </Reason>
        )}
        {open && !o.done && o.today && !o.today.sessionDone && o.today.amount > 0 && (
          <p className="text-sm text-quiet">Today&apos;s session: {formatProgress(o.today.amount, o.amount, o.unit)}</p>
        )}
      </div>
      <SafetyNote note={o.safetyNote} />
      {named && open && !o.done && <TurnIn {...o} />}
    </div>
  );
}

/**
 * A quest under way: what to do, its mentor's words, a progress bar with its numbers, the reward,
 * and the ways to turn it in or drop it. One that hasn't moved for a while asks "Still on your
 * path?"; everything else works while the question waits.
 */
function ActiveQuest(props: DetailsProps & { quest: ActiveQuestView }) {
  const { quest: q } = props;
  const { saving, error, send } = useQuestActions(q.id, props);

  const progress = formatProgress(q.progress, q.targetAmount, q.unit);
  return (
    <ParchmentSheet aria-labelledby={DETAILS_HEADING} className="flex flex-col gap-3">
      {props.justAccepted && <Notice role="status">Quest accepted. Logs count from now on.</Notice>}
      <QuestHeading art={q.art} title={whatToDo(q)} note={q.skillName} />
      <MentorLine mentor={q.mentor} />
      <div className="flex flex-col gap-1">
        <ProgressBar
          label={`${q.activityName} quest progress`}
          value={q.progress}
          max={q.targetAmount}
          percent={(q.progress / q.targetAmount) * 100}
          valueText={progress}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold tabular-nums">{progress}</p>
          <RarityTag rarity={q.rarity} />
        </div>
      </div>
      <SafetyNote note={q.safetyNote} />
      {q.stale && (
        <LetGoQuestion
          title="Still on your path?"
          text={`Keep it, or swap it for new cards.${
            q.progress > 0 ? " Swapping lets its progress go." : ""
          }`}
          keep={{ label: saving === "KEEP" ? "Keeping…" : "Keep", onClick: () => send("KEEP") }}
          letGo={{ label: saving === "SWAP" ? "Dealing…" : "Swap", onClick: () => send("SWAP") }}
          disabled={saving !== null}
        />
      )}
      <Reward xp={q.xpReward}>
        <TurnIn {...q} />
      </Reward>
      {/* The question above already offers to let a stale quest go. */}
      {!q.stale && (
        <DropQuest
          name={q.activityName}
          hasProgress={q.progress > 0}
          dropping={saving === "DROP"}
          disabled={saving !== null}
          onDrop={() => send("DROP")}
        />
      )}
      <ErrorNotice>{error}</ErrorNotice>
    </ParchmentSheet>
  );
}

/** Keep a quest, or let it go for new cards. */
function LetGoQuestion(props: {
  title: string;
  text: string;
  keep: { label: string; onClick: () => void };
  letGo: { label: string; onClick: () => void };
  disabled: boolean;
}) {
  return (
    <Panel tone="accent" role="group" aria-label={props.title} className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold">{props.title}</h3>
        <p className="text-sm text-quiet">{props.text}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={props.keep.onClick} disabled={props.disabled}>
          {props.keep.label}
        </Button>
        <Button variant="secondary" onClick={props.letGo.onClick} disabled={props.disabled}>
          {props.letGo.label}
        </Button>
      </div>
    </Panel>
  );
}

/** The most recent completed quests, folded away. `total` counts every one. */
function CompletedQuests({ quests, total }: { quests: CompletedQuestView[]; total: number }) {
  if (quests.length === 0) return null;
  return (
    <QuestGroup title="Completed" folded>
      {total > quests.length && (
        <li className="px-3 text-sm text-quiet">
          Your latest {quests.length} of {total}.
        </li>
      )}
      {quests.map((q) => (
        <li key={q.id} className="flex items-center gap-3 rounded-md bg-row px-3 py-2 text-sm">
          <ActivityIcon art={q.art} />
          <span className="min-w-0 flex-1">
            {q.kind === "ELITE" && "Elite: "}
            {[whatToDo(q), howOften(q)].filter(Boolean).join(" · ")} {withRelated(q.related)}{" "}
            {q.rarity !== "COMMON" && <RarityTag rarity={q.rarity} />}
          </span>
          <span className="shrink-0 font-semibold text-good">+{q.xpPaid} XP</span>
        </li>
      ))}
    </QuestGroup>
  );
}
