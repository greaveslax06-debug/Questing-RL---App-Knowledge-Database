"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatAmount,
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
  QuestSlotView,
} from "@/lib/types";
import { COULD_NOT_REACH, MentorLine, OfferCards } from "./OfferCards";
import { FocusHeader } from "./DailyFocus";
import { FINISH_YESTERDAY_HREF } from "./FinishYesterday";
import { SheetScreen } from "./SheetScreen";
import { UpgradeQuestion } from "./UpgradeQuestion";
import { XpReward } from "./XpReward";
import {
  Button,
  Card,
  ErrorNotice,
  Eyebrow,
  Notice,
  Panel,
  ProgressBar,
  RarityTag,
  SafetyNote,
  Tag,
  buttonClass,
  cx,
} from "./ui";

// The quest log: the day's focus first, then a panel for each quest slot, with its active quest or the cards to choose
// from, the Elite slots after the Standard ones, then the completed quests. Renders what the API returns; it works nothing out.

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

function QuestLog(props: {
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
  reload: () => void;
  /** No question or moment is up. */
  settled: boolean;
}) {
  const { sheet, onUpdate } = props;
  /** The slot that changed last on this visit: a quest accepted, or one let go for new cards. */
  const [changed, setChanged] = useState<{ kind: QuestKind; slotIndex: number; to: "QUEST" | "CARDS" } | null>(null);

  // An accepted quest that rolled an upgrade. It starts once the player has answered.
  const waiting =
    sheet.questSlots.map((s) => ({ kind: "STANDARD" as const, ...s })).find((s) => s.upgrade) ??
    sheet.eliteSlots.map((s) => ({ kind: "ELITE" as const, ...s })).find((s) => s.upgrade);
  const isAsking = waiting !== undefined;

  // What was on show made way for something else, so bring the slot's panel back into view,
  // once any question about it is answered.
  useEffect(() => {
    if (changed && !isAsking) document.getElementById(slotHeadingId(changed.kind, changed.slotIndex))?.focus();
  }, [changed, isAsking]);

  const slotProps = (kind: QuestKind, { slotIndex }: { slotIndex: number }): SlotProps => ({
    sheet,
    headingId: slotHeadingId(kind, slotIndex),
    justAccepted: changed?.to === "QUEST" && changed.kind === kind && changed.slotIndex === slotIndex,
    onUpdate,
    onAccepted: () => setChanged({ kind, slotIndex, to: "QUEST" }),
    onLetGo: () => setChanged({ kind, slotIndex, to: "CARDS" }),
    onGone: props.reload,
  });

  const isFocus = (quest: { id: string } | null) => quest !== null && sheet.focus?.active.includes(quest.id) === true;
  const panels = [
    ...sheet.questSlots.map((slot) => ({
      inFocus: isFocus(slot.quest),
      panel: <QuestSlot key={`standard-${slot.slotIndex}`} slot={slot} {...slotProps("STANDARD", slot)} />,
    })),
    ...sheet.eliteSlots.map((slot) => ({
      inFocus: isFocus(slot.quest),
      panel: <EliteSlot key={`elite-${slot.slotIndex}`} slot={slot} {...slotProps("ELITE", slot)} />,
    })),
  ];

  const hasFocus = sheet.focus !== null && sheet.focus.active.length + sheet.focus.finished.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Quest log</h1>
        <p className="text-sm opacity-70">{formatQuestsCompleted(sheet.questsCompleted)}</p>
      </header>

      {/* It waits for the morning's questions and news. */}
      {waiting?.upgrade && props.settled && (
        <UpgradeQuestion
          key={waiting.upgrade.questId}
          offer={waiting.upgrade}
          onUpdate={onUpdate}
          onAnswered={() => setChanged({ kind: waiting.kind, slotIndex: waiting.slotIndex, to: "QUEST" })}
          onGone={props.reload}
        />
      )}

      {sheet.focus && <FocusHeader sheet={sheet} focus={sheet.focus} onUpdate={onUpdate} onGone={props.reload} />}
      {panels.filter((p) => p.inFocus).map((p) => p.panel)}

      {hasFocus && panels.some((p) => !p.inFocus) && <h2 className="text-lg font-semibold">The rest of your log</h2>}
      {sheet.freshQuestsDue && <FreshQuestsPanel gameDate={sheet.gameDate} onUpdate={onUpdate} onGone={props.reload} />}

      {panels.filter((p) => !p.inFocus).map((p) => p.panel)}
      <CompletedQuests quests={sheet.completedQuests} total={sheet.questsCompleted} />
    </div>
  );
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
        <h2 id="fresh-quests-title" className="text-lg font-semibold">
          Want fresh quests for today?
        </h2>
        <p className="text-sm opacity-80">
          Some of your cards are from an earlier day. Trade them for new ones, or keep them. Quests you&apos;ve accepted
          stay either way.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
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

const slotHeadingId = (kind: QuestKind, slotIndex: number) => `${kind.toLowerCase()}-quest-slot-${slotIndex}`;

type SlotProps = {
  sheet: CharacterSheet;
  headingId: string;
  justAccepted: boolean;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
  /** Its quest was dropped or swapped, and the slot is open again. */
  onLetGo: () => void;
  /** The quest or its question changed elsewhere: load the sheet again. */
  onGone: () => void;
};

/** The cards made with Create a quest that would fill a slot. */
function createdFor(sheet: CharacterSheet, kind: QuestKind, slotIndex: number): CreatedOfferView[] {
  return sheet.createdOffers.filter((o) => o.kind === kind && o.slotIndex === slotIndex);
}

/** Behind the question about an upgrade: the slot is taken, and its quest starts with the answer. */
function WaitingQuest({ name, headingId }: { name: string; headingId: string }) {
  return (
    <Panel as="section" tone="accent" aria-labelledby={headingId} className="flex flex-col gap-1">
      <h2 id={headingId} tabIndex={-1} className="text-lg font-semibold outline-none">
        {name}
      </h2>
      <p className="text-sm opacity-80">This quest begins once you&apos;ve answered its upgrade.</p>
    </Panel>
  );
}

/** One quest slot's panel: its active quest, or the cards to choose from. */
function QuestSlot(props: SlotProps & { slot: QuestSlotView }) {
  const { slot, sheet, headingId } = props;
  const created = createdFor(sheet, "STANDARD", slot.slotIndex);
  if (slot.upgrade) return <WaitingQuest name={slot.upgrade.picked.asks[0].activityName} headingId={headingId} />;
  if (slot.quest) {
    return (
      <ActiveQuest
        key={slot.quest.id}
        quest={slot.quest}
        headingId={headingId}
        justAccepted={props.justAccepted}
        onUpdate={props.onUpdate}
        onLetGo={props.onLetGo}
        onGone={props.onGone}
      />
    );
  }
  if (slot.offer) {
    return (
      <QuestOffer
        key={slot.offer.id}
        offer={slot.offer}
        created={created}
        sheet={sheet}
        headingId={headingId}
        onUpdate={props.onUpdate}
        onAccepted={props.onAccepted}
      />
    );
  }
  return (
    <Panel as="section" aria-labelledby={headingId} className="flex flex-col gap-1">
      <h2 id={headingId} tabIndex={-1} className="text-lg font-semibold outline-none">
        Resting quest slot
      </h2>
      <p className="text-sm opacity-70">
        You&apos;ve done so much today that no new quests are left to offer. Fresh ones arrive with the new day.
      </p>
      <CreatedOffers offers={created} />
    </Panel>
  );
}

/** One Elite slot's panel: its active quest, its cards, or when its next cards arrive. */
function EliteSlot(props: SlotProps & { slot: EliteSlotView }) {
  const { slot, sheet, headingId } = props;
  const created = createdFor(sheet, "ELITE", slot.slotIndex);
  if (slot.upgrade) return <WaitingQuest name={slot.upgrade.picked.asks[0].activityName} headingId={headingId} />;
  if (slot.quest) {
    return (
      <ActiveEliteQuest
        key={slot.quest.id}
        quest={slot.quest}
        headingId={headingId}
        justAccepted={props.justAccepted}
        onUpdate={props.onUpdate}
        onLetGo={props.onLetGo}
        onGone={props.onGone}
      />
    );
  }
  if (slot.offer) {
    return (
      <QuestOffer
        key={slot.offer.id}
        offer={slot.offer}
        created={created}
        sheet={sheet}
        headingId={headingId}
        onUpdate={props.onUpdate}
        onAccepted={props.onAccepted}
      />
    );
  }
  return (
    <Panel as="section" aria-labelledby={headingId} className="flex flex-col gap-1">
      <h2 id={headingId} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold outline-none">
        <Tag>Elite</Tag> {slot.nextCardsOn ? "Rest after your trial" : "Resting quest slot"}
      </h2>
      <p className="text-sm opacity-70">
        {slot.nextCardsOn
          ? `You've earned a breather. New Elite quest cards arrive on ${formatGameDate(slot.nextCardsOn)}.`
          : "No Elite quests are left to offer right now. New ones arrive as your other quests move on."}
      </p>
      <CreatedOffers offers={created} />
    </Panel>
  );
}

/** An open slot: its Random cards, and links to any made with Create a quest. */
function QuestOffer(props: {
  offer: QuestOfferView;
  created: CreatedOfferView[];
  headingId: string;
  sheet: CharacterSheet;
  onUpdate: (sheet: CharacterSheet) => void;
  onAccepted: () => void;
}) {
  return (
    <Panel as="section" tone="open" aria-labelledby={props.headingId} className="flex flex-col gap-2">
      <h2 id={props.headingId} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold outline-none">
        {props.offer.kind === "ELITE" ? (
          <>
            <Tag>Elite</Tag> Choose your Elite quest
          </>
        ) : (
          <>
            <Tag>Open</Tag> Choose your quest
          </>
        )}
      </h2>
      <CreatedOffers offers={props.created} />
      <OfferCards offer={props.offer} sheet={props.sheet} onUpdate={props.onUpdate} onAccepted={props.onAccepted} />
    </Panel>
  );
}

/** The way back to cards from an attribute or a skill, which stay until they're used or replaced. */
function CreatedOffers({ offers }: { offers: CreatedOfferView[] }) {
  if (offers.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <p className="opacity-80">Also dealt for you:</p>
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

/**
 * An Elite quest under way: the days left, then each thing it asks for with its own bar and Turn
 * in button.
 */
function ActiveEliteQuest(
  props: QuestActionProps & { quest: ActiveEliteQuestView; headingId: string; justAccepted: boolean },
) {
  const { quest: q } = props;
  const { saving, error, send } = useQuestActions(q.id, props);
  const [main] = q.objectives;
  return (
    <Card as="article" rarity={q.rarity} className="flex flex-col gap-3">
      {props.justAccepted && (
        <Notice role="status">Elite quest accepted. Activities you log from now on count toward it.</Notice>
      )}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag>Elite</Tag> <RarityTag rarity={q.rarity} />
          </div>
          <p className="text-sm font-semibold">{q.waitsFor ? "Time's up" : daysLeftLine(q.daysLeft)}</p>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={props.headingId} tabIndex={-1} className="text-xl font-bold outline-none">
            {q.objectives.length > 1 ? main.activityName : whatToDo({ ...main, targetAmount: main.amount })}
          </h2>
          <XpReward xp={q.xpReward} />
        </div>
        <p className="text-xs opacity-75">
          {main.skillName} · {q.waitsFor ? "ran" : "runs"} through {formatGameDate(q.endsOn)}
        </p>
      </div>
      <MentorLine mentor={q.mentor} />
      {q.objectives.map((o) => (
        <EliteObjective key={o.id} objective={o} named={q.objectives.length > 1} open={q.waitsFor === null} />
      ))}
      {q.waitsFor && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            Did more on {formatWeekday(q.waitsFor)} than you logged? Add it before midnight, and it can still complete
            this quest. What you do today can&apos;t.
          </p>
          <Link href={FINISH_YESTERDAY_HREF} className={buttonClass("secondary", "md", "w-full text-center font-semibold")}>
            Finish yesterday
          </Link>
        </div>
      )}
      <DropQuest
        name={main.activityName}
        hasProgress={q.objectives.some((o) => o.progress > 0 || (o.today !== null && o.today.amount > 0))}
        dropping={saving === "DROP"}
        disabled={saving !== null}
        onDrop={() => send("DROP")}
      />
      <ErrorNotice>{error}</ErrorNotice>
    </Card>
  );
}

function daysLeftLine(daysLeft: number): string {
  return daysLeft === 0 ? "Last day" : `${formatAmount(daysLeft, "DAYS")} left`;
}

/**
 * One thing an Elite quest asks for: what it takes, how far it is and, until it's done, Turn in.
 * `named` when there are several. `open` until the quest's time is up.
 */
function EliteObjective(props: { objective: EliteObjectiveView; named: boolean; open: boolean }) {
  const { objective: o, named, open } = props;
  const progress = formatProgress(o.progress, o.needed, o.sessions === null ? o.unit : "SESSIONS");
  return (
    <div className={cx("flex flex-col gap-2", named && "border-t border-current/20 pt-3")}>
      {named && (
        <h3 className="font-semibold">
          {o.done && "✓ "}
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
          <p className="text-sm opacity-80">Today&apos;s session is done. Each day counts once, so the next one waits for tomorrow.</p>
        )}
        {open && !o.done && o.today && !o.today.sessionDone && o.today.amount > 0 && (
          <p className="text-sm opacity-80">Today&apos;s session: {formatProgress(o.today.amount, o.amount, o.unit)}</p>
        )}
      </div>
      <SafetyNote note={o.safetyNote} />
      {open && !o.done && (
        <Link
          href={turnInHref(o.activityCode, o.remaining)}
          aria-label={`Turn in ${o.activityName}`}
          className={buttonClass("secondary", "md", "w-full text-center font-semibold")}
        >
          Turn in
        </Link>
      )}
    </div>
  );
}

/**
 * A quest under way: its name, a wide progress bar with its numbers, and the ways to turn it in
 * or drop it. One that hasn't moved for a while asks "Still on your path?"; everything else
 * works while the question waits.
 */
function ActiveQuest(props: QuestActionProps & { quest: ActiveQuestView; headingId: string; justAccepted: boolean }) {
  const { quest: q } = props;
  const { saving, error, send } = useQuestActions(q.id, props);

  const progress = formatProgress(q.progress, q.targetAmount, q.unit);
  return (
    <Card as="article" rarity={q.rarity} className="flex flex-col gap-3">
      {props.justAccepted && <Notice role="status">Quest accepted. Activities you log from now on count toward it.</Notice>}
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id={props.headingId} tabIndex={-1} className="text-xl font-bold outline-none">
            {whatToDo(q)}
          </h2>
          <XpReward xp={q.xpReward} />
        </div>
        <div className="flex items-center gap-2">
          <RarityTag rarity={q.rarity} />
          <p className="text-xs opacity-75">{q.skillName}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <ProgressBar
          label={`${q.activityName} quest progress`}
          value={q.progress}
          max={q.targetAmount}
          percent={(q.progress / q.targetAmount) * 100}
          valueText={progress}
        />
        <p className="text-sm font-semibold tabular-nums">{progress}</p>
      </div>
      <MentorLine mentor={q.mentor} />
      <SafetyNote note={q.safetyNote} />
      {q.stale && (
        <LetGoQuestion
          title="Still on your path?"
          text={`This quest has been waiting for you. Keep it for as long as you like, or swap it for new cards.${
            q.progress > 0 ? " Swapping lets its progress go." : ""
          }`}
          keep={{ label: saving === "KEEP" ? "Keeping…" : "Keep", onClick: () => send("KEEP") }}
          letGo={{ label: saving === "SWAP" ? "Dealing…" : "Swap", onClick: () => send("SWAP") }}
          disabled={saving !== null}
        />
      )}
      <Link
        href={turnInHref(q.activityCode, q.remaining)}
        aria-label={`Turn in ${q.activityName}`}
        className={buttonClass("secondary", "md", "w-full text-center font-semibold")}
      >
        Turn in
      </Link>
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
    </Card>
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
        <h3 className="font-semibold">{props.title}</h3>
        <p className="text-sm opacity-80">{props.text}</p>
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

/** The most recent completed quests. `total` counts every one. */
function CompletedQuests({ quests, total }: { quests: CompletedQuestView[]; total: number }) {
  if (quests.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">Completed quests</h2>
      {total > quests.length && <p className="text-sm opacity-70">Your latest {quests.length} of {total}.</p>}
      <ul className="flex flex-col gap-1">
        {quests.map((q) => (
          <li key={q.id} className="flex items-baseline justify-between gap-3 text-sm">
            <span>
              ✓ {q.kind === "ELITE" && "Elite: "}
              {[whatToDo(q), howOften(q)].filter(Boolean).join(" · ")} {withRelated(q.related)}{" "}
              {q.rarity !== "COMMON" && <RarityTag rarity={q.rarity} />}
            </span>
            <span className="shrink-0 opacity-70">+{q.xpPaid} XP</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
