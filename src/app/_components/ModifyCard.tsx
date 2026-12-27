"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import { activityBaseName, formatAmount, formatQuestTarget, unitName } from "@/lib/format";
import { searchActivities } from "@/lib/search";
import type { ActivitiesResponse, ActivityOption, AttributeView, QuestCardView, QuestKind } from "@/lib/types";
import { INTENSITY_LABEL, SearchResult, groupActivities } from "./Logbook";
import { Button, ErrorNotice, Input, Panel, RowButton, SafetyNote, Select, Tabs, type TabItem } from "./ui";

// Modifying a quest card (docs/QUEST_SYSTEM.md, Modifying a card): find an activity by search,
// by attribute or by skill, then pick its version and target. On an Elite card only the activity
// changes. The server checks the change and sets the card's XP.

/** What the player changed a card into. An Elite quest's target isn't theirs to set. */
export type CardChange = { activityCode: string; targetAmount?: number };

/** Takes the card's place while it's being changed. */
export function ModifyCard(props: {
  card: QuestCardView;
  kind: QuestKind;
  attributes: readonly AttributeView[];
  /** The flat XP a modified quest pays. */
  xp: number;
  saving: boolean;
  error: string | null;
  onSave: (change: CardChange) => void;
  onCancel: () => void;
}) {
  const { card } = props;
  const isElite = props.kind === "ELITE";
  const [activities, setActivities] = useState<ActivityOption[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<ActivityOption | null>(null);
  const [target, setTarget] = useState(String(card.targetAmount));
  const [finding, setFinding] = useState(false);
  const [invalid, setInvalid] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/activities");
        if (!res.ok) throw new Error();
        const body = (await res.json()) as ActivitiesResponse;
        if (!cancelled) setActivities(body.activities.filter((a) => (isElite ? a.elite !== null : a.canBeQuest)));
      } catch {
        if (!cancelled) setLoadError("The quest book didn't open. Go back and try again.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isElite]);

  useEffect(() => {
    heading.current?.focus();
  }, [finding]);

  const activity = chosen ?? activities?.find((a) => a.code === card.activityCode) ?? null;
  const versions = useMemo(
    () => (activities && activity ? groupActivities(activities.filter((a) => a.activityGroup === activity.activityGroup))[0].versions : []),
    [activities, activity],
  );

  /** A new activity or version fills in its default target. */
  function choose(next: ActivityOption) {
    setChosen(next);
    setTarget(String(next.defaultAmount));
    setInvalid(null);
    setFinding(false);
  }

  function save(from: ActivityOption) {
    if (isElite) {
      props.onSave({ activityCode: from.code });
      return;
    }
    const amount = Number(target);
    if (target.trim() === "" || !Number.isFinite(amount) || amount < from.defaultAmount || amount > from.maxAmountPerLog) {
      setInvalid(`Choose a target from ${formatAmount(from.defaultAmount, from.unit)} to ${formatAmount(from.maxAmountPerLog, from.unit)}.`);
      return;
    }
    setInvalid(null);
    props.onSave({ activityCode: from.code, targetAmount: amount });
  }

  return (
    <Panel as="section" padding="lg" aria-label="Modify this card" className="my-3 flex flex-col gap-4 bg-surface">
      <div className="flex flex-col gap-1">
        <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">
          {finding ? "Find an activity" : "Modify this card"}
        </h3>
        {!finding && (
          <p className="text-sm opacity-80">
            {isElite && "You can change an Elite quest's activity, but not its target. "}
            Any change makes it a flat {props.xp} XP. Reset card brings back the quest you were dealt.
          </p>
        )}
      </div>

      {!activities ? (
        <>
          {loadError ? <ErrorNotice>{loadError}</ErrorNotice> : <p className="text-sm opacity-60">Opening the quest book…</p>}
          <Button variant="secondary" onClick={props.onCancel}>
            Back
          </Button>
        </>
      ) : finding || !activity ? (
        <ActivityFinder
          activities={activities}
          attributes={props.attributes}
          onPick={choose}
          onCancel={() => (activity ? setFinding(false) : props.onCancel())}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p>
              <span className="block font-semibold">{isElite ? activity.name : activityBaseName(activity.name)}</span>
              <span className="text-sm opacity-70">
                {activity.skillName} · {CATEGORY_LABELS[activity.category]}
              </span>
            </p>
            <Button variant="secondary" size="sm" onClick={() => setFinding(true)} disabled={props.saving} className="shrink-0">
              Change activity
            </Button>
          </div>

          {activity.elite && isElite && (
            <p>
              <span className="block text-sm font-semibold">It asks for</span>
              {formatQuestTarget({
                kind: "ELITE",
                targetAmount: activity.defaultAmount,
                unit: activity.unit,
                sessions: activity.elite.sessions,
              })}
            </p>
          )}

          {!isElite && versions.length > 1 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold">Version</legend>
              {versions.map((v) => (
                <label key={v.code} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={`version-${card.position}`}
                    checked={v.code === activity.code}
                    disabled={props.saving}
                    onChange={() => choose(v)}
                  />
                  <span>
                    {v.name} <span className="opacity-60">({INTENSITY_LABEL[v.intensity]})</span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}

          {!isElite && (
            <div className="flex flex-col gap-1">
              <label htmlFor={`target-${card.position}`} className="text-sm font-semibold">
                Target <span className="font-normal opacity-70">({unitName(activity.unit)})</span>
              </label>
              <Input
                id={`target-${card.position}`}
                type="number"
                inputMode="decimal"
                min={activity.defaultAmount}
                max={activity.maxAmountPerLog}
                step="any"
                value={target}
                disabled={props.saving}
                onChange={(e) => setTarget(e.target.value)}
              />
              <p className="text-xs opacity-60">
                From {formatAmount(activity.defaultAmount, activity.unit)} to{" "}
                {formatAmount(activity.maxAmountPerLog, activity.unit)}.
              </p>
            </div>
          )}

          <SafetyNote note={activity.safetyNote} />
          <ErrorNotice>{invalid ?? props.error}</ErrorNotice>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={props.onCancel} disabled={props.saving}>
              Back
            </Button>
            <Button onClick={() => save(activity)} disabled={props.saving} className="flex-1">
              {props.saving ? "Rewriting…" : "Change this card"}
            </Button>
          </div>
        </>
      )}
    </Panel>
  );
}

type FinderTab = "search" | "attribute" | "skill";

const FINDER_TABS: readonly TabItem<FinderTab>[] = [
  { id: "search", label: "Search" },
  { id: "attribute", label: "By attribute" },
  { id: "skill", label: "By skill" },
];

function ActivityFinder(props: {
  activities: readonly ActivityOption[];
  attributes: readonly AttributeView[];
  onPick: (activity: ActivityOption) => void;
  onCancel: () => void;
}) {
  const { activities, attributes } = props;
  const [tab, setTab] = useState<FinderTab>("search");
  const [query, setQuery] = useState("");
  const [attribute, setAttribute] = useState("");
  const [skillId, setSkillId] = useState("");

  const results = useMemo(() => searchActivities(activities, query), [activities, query]);
  const skills = useMemo(() => {
    const byId = new Map(activities.map((a) => [a.skillId, { id: a.skillId, name: a.skillName, category: a.category }]));
    return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [activities]);
  const listed =
    tab === "attribute"
      ? activities.filter((a) => a.attribute === attribute)
      : tab === "skill"
        ? activities.filter((a) => a.skillId === skillId)
        : [];

  return (
    <div className="flex flex-col gap-3">
      <Tabs label="Find an activity" items={FINDER_TABS} selected={tab} onSelect={setTab} />
      <div role="tabpanel" className="flex flex-col gap-2">
        {tab === "search" && (
          <Input
            type="search"
            aria-label="Search activities"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try “tennis”, “yoga” or “budget”"
          />
        )}
        {tab === "attribute" && (
          <Select aria-label="Attribute" value={attribute} onChange={(e) => setAttribute(e.target.value)}>
            <option value="">Choose an attribute</option>
            {attributes.map((a) => (
              <option key={a.code} value={a.code}>
                {a.name}
              </option>
            ))}
          </Select>
        )}
        {tab === "skill" && (
          <Select aria-label="Skill" value={skillId} onChange={(e) => setSkillId(e.target.value)}>
            <option value="">Choose a skill</option>
            {CATEGORIES.map((category) => (
              <optgroup key={category} label={CATEGORY_LABELS[category]}>
                {skills
                  .filter((s) => s.category === category)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
        )}
        <ul className="flex flex-col gap-1">
          {tab === "search" && query.trim() !== "" && results.length === 0 && (
            <li className="text-sm opacity-70">Nothing matches that yet. Try another word, or look by attribute or skill.</li>
          )}
          {tab === "search" && results.map((m) => <SearchResult key={m.activity.code} match={m} onPick={props.onPick} />)}
          {groupActivities(listed).map((g) => (
            <li key={g.group}>
              <RowButton onClick={() => props.onPick(g.versions[0])}>
                <span>{g.label}</span>
                <span className="shrink-0 text-xs opacity-60">{g.versions[0].skillName}</span>
              </RowButton>
            </li>
          ))}
        </ul>
      </div>
      <Button variant="secondary" onClick={props.onCancel} className="self-start">
        Back
      </Button>
    </div>
  );
}
