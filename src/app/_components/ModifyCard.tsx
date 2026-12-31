"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { actionName, amountPicks, byLabel, groupActivities, shownName, versionAtAmount, versionsOf } from "@/lib/activities";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/categories";
import { activityBaseName, formatAmount, howOften, unitName, whatToDo } from "@/lib/format";
import { searchActivities } from "@/lib/search";
import type { ActivitiesResponse, ActivityOption, AttributeView, QuestCardView, QuestKind } from "@/lib/types";
import { ActivityName, SearchResult } from "./Logbook";
import {
  Button,
  ErrorNotice,
  Input,
  RadioRow,
  Reason,
  RowButton,
  SafetyNote,
  Select,
  TabPanel,
  Tabs,
  ActivityBadge,
  type TabItem,
} from "./ui";

// Modifying a quest card (docs/QUEST_SYSTEM.md, Modifying a card): find an activity by search,
// by attribute or by skill, then set its target. Where an activity's versions are different actions,
// the player picks one. On an Elite card only the activity changes. The server checks the change,
// works out the version from the target and sets the card's XP.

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
    () => (activities && activity ? versionsOf(activities, activity) : []),
    [activities, activity],
  );

  /** The lightest version when the target picks between them, or the chosen action. Its default is the lowest target. */
  const lowest = activity && amountPicks(activity) ? versions[0] : activity;

  /** A new activity or action fills in its lowest target. Of several versions, it opens on the first. */
  function choose([next]: readonly ActivityOption[]) {
    setChosen(next);
    setTarget(String((amountPicks(next) ? versionsOf(activities ?? [], next)[0] : next).defaultAmount));
    setInvalid(null);
    setFinding(false);
  }

  function save(from: ActivityOption, lowestTarget: number) {
    if (isElite) {
      props.onSave({ activityCode: from.code });
      return;
    }
    const amount = Number(target);
    if (target.trim() === "" || !Number.isFinite(amount) || amount < lowestTarget || amount > from.maxAmountPerLog) {
      setInvalid(`Choose a target from ${formatAmount(lowestTarget, from.unit)} to ${formatAmount(from.maxAmountPerLog, from.unit)}.`);
      return;
    }
    setInvalid(null);
    props.onSave({ activityCode: from.code, targetAmount: amount });
  }

  return (
    <section aria-label="Modify this card" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">
          {finding ? "Find an activity" : "Modify this card"}
        </h3>
        {!finding && (
          <div className="text-sm text-quiet">
            {isElite && <p>You can change the activity, not the target.</p>}
            <Reason why="Reset card brings back the quest you were dealt.">Any change makes it {props.xp} XP.</Reason>
          </div>
        )}
      </div>

      {!activities ? (
        <>
          {loadError ? <ErrorNotice>{loadError}</ErrorNotice> : <p className="text-sm text-quiet">Opening the quest book…</p>}
          <Button variant="secondary" onClick={props.onCancel}>
            Back
          </Button>
        </>
      ) : finding || !activity || !lowest ? (
        <ActivityFinder
          activities={activities}
          attributes={props.attributes}
          onPick={choose}
          onCancel={() => (activity ? setFinding(false) : props.onCancel())}
        />
      ) : (
        <>
          <div className="flex items-center gap-3">
            <ActivityBadge art={activity.art} />
            <p className="min-w-0 flex-1">
              <span className="block font-semibold">{isElite ? shownName(activity) : activityBaseName(activity.name)}</span>
              <span className="text-sm text-quiet">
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
              {whatToDo({ activityName: shownName(activity), targetAmount: activity.defaultAmount, unit: activity.unit })}
              <span className="block text-sm text-quiet">{howOften({ kind: "ELITE", sessions: activity.elite.sessions })}</span>
            </p>
          )}

          {!isElite && !amountPicks(activity) && versions.length > 1 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold">Which one?</legend>
              {versions.map((v) => (
                <RadioRow
                  key={v.code}
                  name={`version-${card.position}`}
                  checked={v.code === activity.code}
                  disabled={props.saving}
                  onChange={() => choose([v])}
                >
                  {actionName(v)}
                </RadioRow>
              ))}
            </fieldset>
          )}

          {!isElite && (
            <div className="flex flex-col gap-1">
              <label htmlFor={`target-${card.position}`} className="text-sm font-semibold">
                Target <span className="font-normal text-quiet">({unitName(activity.unit)})</span>
              </label>
              <Input
                id={`target-${card.position}`}
                type="number"
                inputMode="decimal"
                min={lowest.defaultAmount}
                max={activity.maxAmountPerLog}
                step="any"
                value={target}
                disabled={props.saving}
                onChange={(e) => setTarget(e.target.value)}
              />
              <p className="text-xs text-quiet">
                From {formatAmount(lowest.defaultAmount, activity.unit)} to{" "}
                {formatAmount(activity.maxAmountPerLog, activity.unit)}.
              </p>
            </div>
          )}

          <SafetyNote note={(isElite ? activity : versionAtAmount(activity, versions, Number(target))).safetyNote} />
          <ErrorNotice>{invalid ?? props.error}</ErrorNotice>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={props.onCancel} disabled={props.saving}>
              Back
            </Button>
            <Button onClick={() => save(activity, lowest.defaultAmount)} disabled={props.saving} className="flex-1">
              {props.saving ? "Rewriting…" : "Change this card"}
            </Button>
          </div>
        </>
      )}
    </section>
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
  onPick: (versions: readonly ActivityOption[]) => void;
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
      <Tabs group="finder" label="Find an activity" items={FINDER_TABS} selected={tab} onSelect={setTab} />
      <TabPanel group="finder" selected={tab} className="flex flex-col gap-2">
        {tab === "search" && (
          <Input
            type="search"
            aria-label="Search activities"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try “tennis” or “yoga”"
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
        <ul className="flex flex-col">
          {tab === "search" && query.trim() !== "" && results.length === 0 && (
            <li className="text-sm text-quiet">No match. Try another word, or look by attribute or skill.</li>
          )}
          {tab === "search" && results.map((m) => <SearchResult key={m.activity.group} match={m} onPick={props.onPick} />)}
          {groupActivities(listed).sort(byLabel).map((g) => (
            <li key={g.group}>
              <RowButton onClick={() => props.onPick(g.versions)}>
                <ActivityName art={g.versions[0].art}>{g.label}</ActivityName>
                <span className="shrink-0 text-xs text-quiet">{g.skillName}</span>
              </RowButton>
            </li>
          ))}
        </ul>
      </TabPanel>
      <Button variant="secondary" onClick={props.onCancel} className="self-start">
        Back
      </Button>
    </div>
  );
}
